from app.store.contenthub import PRESETS, download_preset, search_presets


def test_search_by_brand():
    assert [p.brand for p in search_presets(brand="3M")] == ["3M"]


def test_search_by_text():
    assert search_presets(q="katana")[0].brand == "Kuraray"


def test_all_presets():
    assert len(PRESETS) == 3 and len(search_presets()) == 3
    assert all(p.label == "표준 소성" for p in PRESETS)


def test_download_adds_schedule(repo):
    s = download_preset(repo, PRESETS[0].id)
    assert s.folder == "콘텐츠허브" and repo.get(s.id)
