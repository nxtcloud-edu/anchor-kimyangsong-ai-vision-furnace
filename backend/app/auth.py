"""Optional HTTP basic auth as a pure ASGI middleware (covers HTTP and WebSocket)."""
import base64
import binascii
import secrets
from urllib.parse import parse_qs


class BasicAuthMiddleware:
    def __init__(self, app, user: str, password: str):
        self.app = app
        self._user = user.encode()
        self._pass = password.encode()

    def _ok(self, creds: bytes) -> bool:
        user, sep, pw = creds.partition(b":")
        return bool(sep) and secrets.compare_digest(user, self._user) & secrets.compare_digest(pw, self._pass)

    @staticmethod
    def _decode(value: str) -> bytes:
        try:
            return base64.b64decode(value, validate=True)
        except (binascii.Error, ValueError):
            return b""

    def _authorized(self, scope) -> bool:
        headers = dict(scope["headers"])
        header = headers.get(b"authorization", b"").decode("latin-1")
        scheme, _, value = header.partition(" ")
        if scheme.lower() == "basic" and self._ok(self._decode(value.strip())):
            return True
        if scope["type"] == "websocket":
            query = parse_qs(scope.get("query_string", b"").decode("latin-1"))
            for value in query.get("auth", []):
                # base64("user:pass") or plain "user:pass"
                if self._ok(self._decode(value)) or self._ok(value.encode()):
                    return True
        return False

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket") or self._authorized(scope):
            await self.app(scope, receive, send)
            return
        if scope["type"] == "websocket":
            await receive()  # websocket.connect
            await send({"type": "websocket.close", "code": 1008})
            return
        body = b'{"detail":"Unauthorized"}'
        await send({
            "type": "http.response.start", "status": 401,
            "headers": [
                (b"www-authenticate", b'Basic realm="AIVEX"'),
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode()),
            ],
        })
        await send({"type": "http.response.body", "body": body})
