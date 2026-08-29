import unittest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import extensions
from models.auth_models import Base, Database, Role, Permission
import auth

class UpdateRolePermissionsTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        TestingSessionLocal = sessionmaker(bind=self.engine)
        Base.metadata.create_all(self.engine)
        self._orig_session_local = auth.session_local
        auth.session_local = TestingSessionLocal

        session = TestingSessionLocal()
        db = Database(name="test_db")
        session.add(db)
        session.commit()

        role = Role(name="role1", database_id=db.id)
        session.add(role)

        perm1 = Permission(menu="m1", path="/m1")
        perm2 = Permission(menu="m2", path="/m2")
        session.add_all([perm1, perm2])
        session.commit()
        self.role_id = role.id
        self.perm1_id = perm1.id
        session.close()

    def tearDown(self):
        auth.session_local = self._orig_session_local
        Base.metadata.drop_all(self.engine)

    def test_update_role_name_and_permissions(self):
        auth.update_role_permissions(self.role_id, [self.perm1_id], "new_role")
        session = auth.session_local()
        role = session.get(Role, self.role_id)
        self.assertEqual(role.name, "new_role")
        self.assertEqual([p.id for p in role.permissions], [self.perm1_id])
        session.close()

if __name__ == "__main__":
    unittest.main()
