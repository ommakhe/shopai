from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import inventory, forecast, suppliers, billing, auth
import uvicorn

app = FastAPI(title="ShopAI API", version="1.0.0")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://shopai-6ll4.vercel.app",
        "https://shopai-6ll4-git-main-ommakhes-projects.vercel.app",
        "https://shopai-6ll4-ddm2fypk1-ommakhes-projects.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(inventory.router, prefix="/api/inventory", tags=["inventory"])
app.include_router(forecast.router, prefix="/api/forecast", tags=["forecast"])
app.include_router(suppliers.router, prefix="/api/suppliers", tags=["suppliers"])
app.include_router(billing.router, prefix="/api/billing", tags=["billing"])

@app.get("/")
def root():
    return {"status": "ShopAI API running"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
