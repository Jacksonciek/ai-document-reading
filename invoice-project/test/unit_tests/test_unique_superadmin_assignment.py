import unittest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import auth
from models.auth_models import Base, Database, Role, User

class UniqueSuperadminAssignmentTest(unittest.TestCase):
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

        self.super_role = Role(name="superadmin", database_id=db.id)
        self.other_role = Role(name="role", database_id=db.id)
        self.user1 = User(email="u1@example.com", password="pw", database_id=db.id)
        self.user2 = User(email="u2@example.com", password="pw", database_id=db.id)
        session.add_all([self.super_role, self.other_role, self.user1, self.user2])
        session.commit()
        self.user1_id = self.user1.id
        self.user2_id = self.user2.id
        self.super_role_id = self.super_role.id
        session.close()

    def tearDown(self):
        auth.session_local = self._orig_session_local
        Base.metadata.drop_all(self.engine)

    def test_cannot_assign_second_superadmin(self):
        auth.update_role_and_companies(self.user1_id, self.super_role_id, [])
        with self.assertRaises(ValueError):
            auth.update_role_and_companies(self.user2_id, self.super_role_id, [])

if __name__ == "__main__":
    unittest.main()
