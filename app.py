from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pickle
import pandas as pd
import os

# FastAPI app
app = FastAPI(title="House Price Prediction API")

# Add CORS Middleware to avoid any local origin blocking issues
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Model
with open("gradient_boosting_model.pkl", "rb") as f:
    model = pickle.load(f)

# Load Label Encoder
with open("label_encoder.pkl", "rb") as f:
    label_encoder = pickle.load(f)


# Input Schema
class HouseInput(BaseModel):
    total_sqft: float
    bath: int
    bhk: int
    location: str


# Locations Route
@app.get("/api/locations")
def get_locations():
    return sorted(list(label_encoder.classes_))


# Prediction Route
@app.post("/api/predict")
def predict(data: HouseInput):
    try:
        location_encoded = label_encoder.transform([data.location])[0]
    except Exception:
        # Check if stripping/trimming matches
        clean_loc = data.location.strip()
        try:
            location_encoded = label_encoder.transform([clean_loc])[0]
        except Exception:
            return {
                "error": f"Location '{data.location}' not found in trained dataset."
            }

    input_df = pd.DataFrame([{
        "total_sqft": data.total_sqft,
        "bath": data.bath,
        "BHK": data.bhk,
        "location_encoded": location_encoded
    }])

    prediction = model.predict(input_df)[0]

    return {
        "predicted_price_lakhs": round(float(prediction), 2)
    }

# Ensure the static directory exists before mounting
os.makedirs("static", exist_ok=True)

# Mount static files at root
app.mount("/", StaticFiles(directory="static", html=True), name="static")