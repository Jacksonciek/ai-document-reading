class CodedException(Exception):
    '''
        Defines coded exception to propagate error code.
    '''
    def __init__(self, msg:str, code:str):
        super().__init__(msg)
        self.msg = msg
        self.code = code

class DependencyException(CodedException):
    def __init__(self, msg):
        super().__init__(msg, code="INV-400")

class ConfigException(CodedException):
    def __init__(self, msg):
        super().__init__(msg, code="INV-401")


    


