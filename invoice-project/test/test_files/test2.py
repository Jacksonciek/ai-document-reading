# type: ignore
from utils.accurate_utils import get_accurate_session_id

result, status = get_accurate_session_id("1874666")
print(result, status)
