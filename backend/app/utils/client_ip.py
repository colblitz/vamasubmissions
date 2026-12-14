from fastapi import Request


def client_ip(request: Request) -> str:
    """The visitor's address: nginx passes it as X-Real-IP, otherwise the direct peer."""
    return request.headers.get("x-real-ip") or (request.client.host if request.client else "?")
