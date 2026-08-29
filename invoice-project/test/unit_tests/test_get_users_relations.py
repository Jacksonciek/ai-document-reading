import unittest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import auth
from models.auth_models import Base, Database, Role, User
from models.token_model import Company

class GetUsersRelationsTest(unittest.TestCase):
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
        company = Company(database_id=db.id, company_name="c1")
        user = User(email="u@example.com", password="pw", database_id=db.id)
        user.roles.append(role)
        user.companies.append(company)
        session.add_all([role, company, user])
        session.commit()
        self.user_id = user.id
        session.close()

    def tearDown(self):
        auth.session_local = self._orig_session_local
        Base.metadata.drop_all(self.engine)

    def test_get_users_includes_relations(self):
        users, count = auth.get_users(self.db_id)
        self.assertEqual(count, 1)
        self.assertEqual(len(users), 1)
        user = users[0]
        self.assertEqual(user.id, self.user_id)
        self.assertEqual([r.name for r in user.roles], ["role1"])
        self.assertEqual([c.company_name for c in user.companies], ["c1"])

if __name__ == "__main__":
    unittest.main()
