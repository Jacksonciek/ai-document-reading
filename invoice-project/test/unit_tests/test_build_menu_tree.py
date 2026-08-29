# type: ignore
import unittest

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import auth
from models.auth_models import Base, Permission


class BuildMenuTreeTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        TestSession = sessionmaker(bind=self.engine)
        Base.metadata.create_all(self.engine)
        self._orig_session_local = auth.session_local
        auth.session_local = TestSession

        session = TestSession()
        p1 = Permission(menu="bparent", path="/b")
        p2 = Permission(menu="aparent", path="/a")
        c1 = Permission(menu="aparent/bchild", path="/ab")
        c2 = Permission(menu="aparent/achild", path="/aa")
        session.add_all([p1, p2, c1, c2])
        session.commit()
        self.p1_id = p1.id
        self.p2_id = p2.id
        self.c1_id = c1.id
        self.c2_id = c2.id
        session.close()

    def tearDown(self):
        auth.session_local = self._orig_session_local
        Base.metadata.drop_all(self.engine)

    def test_tree_sorted_by_id(self):
        session = auth.session_local()
        perms = list(reversed(session.query(Permission).all()))
        session.close()
        tree = auth._build_menu_tree(perms)
        self.assertEqual([n["id"] for n in tree], [self.p1_id, self.p2_id])
        child_ids = [c["id"] for c in tree[1]["children"]]
        self.assertEqual(child_ids, [self.c1_id, self.c2_id])


if __name__ == "__main__":
    unittest.main()
