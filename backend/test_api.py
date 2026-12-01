import asyncio
import httpx
from app.main import app

async def run_tests():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        # Test Root Endpoint
        res_root = await client.get("/")
        print("GET / -> Status:", res_root.status_code)
        print("Response:", res_root.json())
        assert res_root.status_code == 200, "Root endpoint should return 200"

        # Test Health Endpoint
        res_health = await client.get("/api/health")
        print("\nGET /api/health -> Status:", res_health.status_code)
        print("Response:", res_health.json())
        assert res_health.status_code == 200, "Health endpoint should return 200"
        assert res_health.json()["status"] == "online", "Service status should be online"

    print("\n>>> ALL API HEALTH & ROUTE TESTS PASSED SUCCESSFULLY! <<<")

if __name__ == "__main__":
    asyncio.run(run_tests())
