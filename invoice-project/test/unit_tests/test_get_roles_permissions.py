import unittest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import auth
from models.auth_models import Base, Database, Role, Permission


class GetRolesPermissionsTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        TestSession = sessionmaker(bind=self.engine)
        Base.metadata.create_all(self.engine)
        self._orig_session_local = auth.session_local
        auth.session_local = TestSession

        session = TestSession()
        db = Database(name="test_db")
        session.add(db)
        session.commit()
        self.db_id = db.id

        role = Role(name="role1", database_id=db.id)
        perm = Permission(menu="m1", path="/m1")
        role.permissions.append(perm)
        session.add_all([role, perm])
        session.commit()
        session.close()

    def tearDown(self):
        auth.session_local = self._orig_session_local
        Base.metadata.drop_all(self.engine)

    def test_roles_include_permissions(self):
        roles = auth.get_roles(self.db_id)
        self.assertEqual(len(roles), 1)
        self.assertEqual(len(roles[0].permissions), 1)
        self.assertEqual(roles[0].permissions[0].menu, "m1")

    def test_search_roles_by_name(self):
        roles = auth.get_roles(self.db_id, "role1")
        self.assertEqual(len(roles), 1)
        self.assertEqual(roles[0].name, "role1")
        empty = auth.get_roles(self.db_id, "unknown")
        self.assertEqual(empty, [])


if __name__ == "__main__":
    unittest.main()
