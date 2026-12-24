from sqlalchemy import select

from models import Tournament, User
from seed_demo import PLAN, seed_demo
from tests.test_seed import make_session_factory


def test_seed_demo_is_complete_and_idempotent():
    db = make_session_factory()()
    first = seed_demo(db)
    assert first["users"] >= 500
    assert first["teams"] >= 60
    status = dict(db.execute(select(Tournament.name, Tournament.status)).all())
    for name, *_, target in PLAN:
        assert status[name] == target, name
    assert seed_demo(db) == first
    names = db.scalars(select(User.username)).all()
    assert not any(n.startswith(("user", "tmp_demo")) and n[-1].isdigit() for n in names)
    db.close()
