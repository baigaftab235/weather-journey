from fastapi import FastAPI, APIRouter, HTTPException, Header, Response, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Environment variables
OPENWEATHERMAP_API_KEY = os.getenv('OPENWEATHERMAP_API_KEY')
EMERGENT_LLM_KEY = os.getenv('EMERGENT_LLM_KEY')

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ================= MODELS =================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    points: int = 0
    level: str = "Beginner"
    streak: int = 0
    last_login: Optional[datetime] = None
    created_at: datetime

class SessionCreate(BaseModel):
    session_id: str

class SessionData(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

class SavedLocation(BaseModel):
    user_id: str
    city: str
    country: str
    lat: float
    lon: float
    is_favorite: bool = False
    added_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChatMessage(BaseModel):
    user_id: str
    message: str
    is_voice: bool = False

class ChatResponse(BaseModel):
    response: str
    timestamp: datetime

# ================= AUTH HELPER =================

async def get_current_user(request: Request, authorization: Optional[str] = Header(None)) -> dict:
    """Get current user from session_token (cookie or Authorization header)"""
    session_token = request.cookies.get("session_token")
    
    if not session_token and authorization:
        if authorization.startswith("Bearer "):
            session_token = authorization.split("Bearer ")[1]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Find session in database
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    # Check expiry
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    # Get user
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    
    return user_doc

# ================= AUTH ROUTES =================

@api_router.post("/auth/session")
async def create_session(session_create: SessionCreate, response: Response):
    """Exchange session_id for session_token"""
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_create.session_id}
            )
            resp.raise_for_status()
            session_data = resp.json()
        
        # Check if user exists
        user_doc = await db.users.find_one({"email": session_data["email"]}, {"_id": 0})
        
        if not user_doc:
            # Create new user
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            user_data = {
                "user_id": user_id,
                "email": session_data["email"],
                "name": session_data["name"],
                "picture": session_data.get("picture"),
                "points": 0,
                "level": "Beginner",
                "streak": 0,
                "last_login": datetime.now(timezone.utc),
                "created_at": datetime.now(timezone.utc)
            }
            await db.users.insert_one(user_data)
            user_doc = user_data
        else:
            user_id = user_doc["user_id"]
            
            # Update last login and calculate streak
            today = datetime.now(timezone.utc).date()
            last_login = user_doc.get("last_login")
            
            if last_login:
                if isinstance(last_login, str):
                    last_login = datetime.fromisoformat(last_login)
                if last_login.tzinfo is None:
                    last_login = last_login.replace(tzinfo=timezone.utc)
                last_login_date = last_login.date()
                
                # Calculate streak
                days_diff = (today - last_login_date).days
                if days_diff == 1:
                    # Consecutive day
                    new_streak = user_doc.get("streak", 0) + 1
                    new_points = user_doc.get("points", 0) + 10  # Daily bonus
                elif days_diff == 0:
                    # Same day
                    new_streak = user_doc.get("streak", 0)
                    new_points = user_doc.get("points", 0)
                else:
                    # Streak broken
                    new_streak = 1
                    new_points = user_doc.get("points", 0) + 5
            else:
                new_streak = 1
                new_points = user_doc.get("points", 0) + 5
            
            # Determine level
            if new_points >= 500:
                level = "Weather Master"
            elif new_points >= 200:
                level = "Explorer"
            else:
                level = "Beginner"
            
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {
                    "last_login": datetime.now(timezone.utc),
                    "streak": new_streak,
                    "points": new_points,
                    "level": level
                }}
            )
            
            user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        
        # Create session
        session_token = session_data["session_token"]
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        # Set cookie
        response.set_cookie(
            key="session_token",
            value=session_token,
            httponly=True,
            secure=True,
            samesite="none",
            path="/",
            max_age=7 * 24 * 60 * 60
        )
        
        return user_doc
    
    except httpx.HTTPError as e:
        logger.error(f"Error exchanging session: {e}")
        raise HTTPException(status_code=400, detail="Invalid session_id")

@api_router.get("/auth/me")
async def get_me(request: Request, authorization: Optional[str] = Header(None)):
    """Get current user info"""
    user = await get_current_user(request, authorization)
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response, authorization: Optional[str] = Header(None)):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    
    if not session_token and authorization:
        if authorization.startswith("Bearer "):
            session_token = authorization.split("Bearer ")[1]
    
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie("session_token", path="/")
    return {"message": "Logged out successfully"}

# ================= WEATHER ROUTES =================

@api_router.get("/weather/current")
async def get_current_weather(
    request: Request,
    city: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    authorization: Optional[str] = Header(None)
):
    """Get current weather for a location"""
    await get_current_user(request, authorization)
    
    try:
        async with httpx.AsyncClient() as client:
            if city:
                url = f"https://api.openweathermap.org/data/2.5/weather?q={city}&appid={OPENWEATHERMAP_API_KEY}&units=metric"
            elif lat and lon:
                url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={OPENWEATHERMAP_API_KEY}&units=metric"
            else:
                raise HTTPException(status_code=400, detail="City or coordinates required")
            
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            
            return {
                "city": data["name"],
                "country": data["sys"]["country"],
                "temperature": data["main"]["temp"],
                "feels_like": data["main"]["feels_like"],
                "temp_min": data["main"]["temp_min"],
                "temp_max": data["main"]["temp_max"],
                "pressure": data["main"]["pressure"],
                "humidity": data["main"]["humidity"],
                "visibility": data.get("visibility", 0) / 1000,  # Convert to km
                "wind_speed": data["wind"]["speed"],
                "wind_deg": data["wind"].get("deg", 0),
                "clouds": data["clouds"]["all"],
                "condition": data["weather"][0]["main"],
                "description": data["weather"][0]["description"],
                "icon": data["weather"][0]["icon"],
                "sunrise": data["sys"]["sunrise"],
                "sunset": data["sys"]["sunset"],
                "dt": data["dt"],
                "timezone": data["timezone"],
                "lat": data["coord"]["lat"],
                "lon": data["coord"]["lon"]
            }
    except httpx.HTTPError as e:
        logger.error(f"Weather API error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch weather data")

@api_router.get("/weather/forecast")
async def get_forecast(
    request: Request,
    city: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    authorization: Optional[str] = Header(None)
):
    """Get 7-day weather forecast"""
    await get_current_user(request, authorization)
    
    try:
        async with httpx.AsyncClient() as client:
            if city:
                # First get coordinates
                geo_url = f"http://api.openweathermap.org/geo/1.0/direct?q={city}&limit=1&appid={OPENWEATHERMAP_API_KEY}"
                geo_resp = await client.get(geo_url)
                geo_data = geo_resp.json()
                if not geo_data:
                    raise HTTPException(status_code=404, detail="City not found")
                lat = geo_data[0]["lat"]
                lon = geo_data[0]["lon"]
            
            # One Call API for forecast
            url = f"https://api.openweathermap.org/data/3.0/onecall?lat={lat}&lon={lon}&exclude=minutely,alerts&appid={OPENWEATHERMAP_API_KEY}&units=metric"
            resp = await client.get(url)
            
            # If 3.0 fails, try 2.5
            if resp.status_code != 200:
                url = f"https://api.openweathermap.org/data/2.5/forecast?lat={lat}&lon={lon}&appid={OPENWEATHERMAP_API_KEY}&units=metric"
                resp = await client.get(url)
                resp.raise_for_status()
                data = resp.json()
                
                # Parse 5-day forecast into daily data
                daily_data = {}
                for item in data["list"]:
                    date = datetime.fromtimestamp(item["dt"]).date()
                    if date not in daily_data:
                        daily_data[date] = []
                    daily_data[date].append(item)
                
                forecast = []
                for date, items in list(daily_data.items())[:7]:
                    temps = [i["main"]["temp"] for i in items]
                    forecast.append({
                        "dt": int(datetime.combine(date, datetime.min.time()).timestamp()),
                        "temp_min": min(temps),
                        "temp_max": max(temps),
                        "temp_day": sum(temps) / len(temps),
                        "condition": items[0]["weather"][0]["main"],
                        "description": items[0]["weather"][0]["description"],
                        "icon": items[0]["weather"][0]["icon"],
                        "humidity": items[0]["main"]["humidity"],
                        "wind_speed": items[0]["wind"]["speed"],
                        "clouds": items[0]["clouds"]["all"],
                        "pop": items[0].get("pop", 0) * 100  # Precipitation probability
                    })
                
                return {"daily": forecast}
            else:
                data = resp.json()
                return {
                    "daily": [{
                        "dt": day["dt"],
                        "temp_min": day["temp"]["min"],
                        "temp_max": day["temp"]["max"],
                        "temp_day": day["temp"]["day"],
                        "condition": day["weather"][0]["main"],
                        "description": day["weather"][0]["description"],
                        "icon": day["weather"][0]["icon"],
                        "humidity": day["humidity"],
                        "wind_speed": day["wind_speed"],
                        "clouds": day["clouds"],
                        "pop": day.get("pop", 0) * 100,
                        "uvi": day.get("uvi", 0)
                    } for day in data.get("daily", [])[:7]]
                }
    except httpx.HTTPError as e:
        logger.error(f"Forecast API error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch forecast data")

@api_router.get("/weather/hourly")
async def get_hourly_forecast(
    request: Request,
    city: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    authorization: Optional[str] = Header(None)
):
    """Get 24-hour weather forecast"""
    await get_current_user(request, authorization)
    
    try:
        async with httpx.AsyncClient() as client:
            if city:
                geo_url = f"http://api.openweathermap.org/geo/1.0/direct?q={city}&limit=1&appid={OPENWEATHERMAP_API_KEY}"
                geo_resp = await client.get(geo_url)
                geo_data = geo_resp.json()
                if not geo_data:
                    raise HTTPException(status_code=404, detail="City not found")
                lat = geo_data[0]["lat"]
                lon = geo_data[0]["lon"]
            
            url = f"https://api.openweathermap.org/data/2.5/forecast?lat={lat}&lon={lon}&appid={OPENWEATHERMAP_API_KEY}&units=metric"
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            
            hourly = [{
                "dt": item["dt"],
                "temp": item["main"]["temp"],
                "feels_like": item["main"]["feels_like"],
                "condition": item["weather"][0]["main"],
                "description": item["weather"][0]["description"],
                "icon": item["weather"][0]["icon"],
                "humidity": item["main"]["humidity"],
                "wind_speed": item["wind"]["speed"],
                "pop": item.get("pop", 0) * 100
            } for item in data["list"][:8]]  # Next 24 hours (8 x 3-hour intervals)
            
            return {"hourly": hourly}
    except httpx.HTTPError as e:
        logger.error(f"Hourly forecast error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch hourly data")

@api_router.get("/weather/air-quality")
async def get_air_quality(
    request: Request,
    lat: float,
    lon: float,
    authorization: Optional[str] = Header(None)
):
    """Get air quality index"""
    await get_current_user(request, authorization)
    
    try:
        async with httpx.AsyncClient() as client:
            url = f"http://api.openweathermap.org/data/2.5/air_pollution?lat={lat}&lon={lon}&appid={OPENWEATHERMAP_API_KEY}"
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            
            aqi_data = data["list"][0]
            aqi = aqi_data["main"]["aqi"]
            
            # AQI levels: 1=Good, 2=Fair, 3=Moderate, 4=Poor, 5=Very Poor
            aqi_labels = {1: "Good", 2: "Fair", 3: "Moderate", 4: "Poor", 5: "Very Poor"}
            aqi_colors = {1: "#00e400", 2: "#ffff00", 3: "#ff7e00", 4: "#ff0000", 5: "#8f3f97"}
            
            return {
                "aqi": aqi,
                "label": aqi_labels.get(aqi, "Unknown"),
                "color": aqi_colors.get(aqi, "#999999"),
                "components": aqi_data["components"]
            }
    except httpx.HTTPError as e:
        logger.error(f"Air quality error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch air quality data")

# ================= USER ROUTES =================

@api_router.get("/user/profile")
async def get_profile(request: Request, authorization: Optional[str] = Header(None)):
    """Get user profile"""
    user = await get_current_user(request, authorization)
    return user

@api_router.post("/user/points")
async def add_points(
    request: Request,
    points: int,
    reason: str,
    authorization: Optional[str] = Header(None)
):
    """Add points to user"""
    user = await get_current_user(request, authorization)
    
    new_points = user["points"] + points
    
    # Determine level
    if new_points >= 500:
        level = "Weather Master"
    elif new_points >= 200:
        level = "Explorer"
    else:
        level = "Beginner"
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"points": new_points, "level": level}}
    )
    
    return {"points": new_points, "level": level}

# ================= SAVED LOCATIONS =================

@api_router.get("/locations")
async def get_saved_locations(request: Request, authorization: Optional[str] = Header(None)):
    """Get user's saved locations"""
    user = await get_current_user(request, authorization)
    
    locations = await db.saved_locations.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).to_list(100)
    
    return locations

@api_router.post("/locations")
async def save_location(
    request: Request,
    location: SavedLocation,
    authorization: Optional[str] = Header(None)
):
    """Save a new location"""
    user = await get_current_user(request, authorization)
    
    # Check if location already exists
    existing = await db.saved_locations.find_one({
        "user_id": user["user_id"],
        "city": location.city
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Location already saved")
    
    # Limit to 5 locations
    count = await db.saved_locations.count_documents({"user_id": user["user_id"]})
    if count >= 5:
        raise HTTPException(status_code=400, detail="Maximum 5 locations allowed")
    
    location_dict = location.dict()
    location_dict["user_id"] = user["user_id"]
    await db.saved_locations.insert_one(location_dict)
    
    return {"message": "Location saved successfully"}

@api_router.delete("/locations/{city}")
async def delete_location(
    request: Request,
    city: str,
    authorization: Optional[str] = Header(None)
):
    """Delete a saved location"""
    user = await get_current_user(request, authorization)
    
    result = await db.saved_locations.delete_one({
        "user_id": user["user_id"],
        "city": city
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Location not found")
    
    return {"message": "Location deleted successfully"}

# ================= CHATBOT =================

@api_router.post("/chatbot")
async def chat_with_bot(
    request: Request,
    chat_msg: ChatMessage,
    authorization: Optional[str] = Header(None)
):
    """Chat with AI weather assistant"""
    user = await get_current_user(request, authorization)
    
    try:
        # Create system message with weather context
        system_message = """You are a friendly weather assistant for Weather AI Pro app. 
        Your role is to help users understand weather conditions and provide advice.
        
        Guidelines:
        - Keep responses SHORT and conversational (2-3 sentences max)
        - Provide outfit recommendations based on temperature
        - Suggest activities based on weather
        - Give safety advice for severe weather
        - Be encouraging and positive
        - Use simple language
        
        Temperature guide:
        - Below 0°C: Very cold, heavy winter clothing
        - 0-10°C: Cold, jacket and warm clothes
        - 10-20°C: Mild, light jacket or sweater
        - 20-30°C: Warm, t-shirt and light clothes
        - Above 30°C: Hot, light breathable clothes, stay hydrated
        """
        
        # Initialize chat
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"weather_chat_{user['user_id']}",
            system_message=system_message
        ).with_model("openai", "gpt-5.2")
        
        # Send message
        user_message = UserMessage(text=chat_msg.message)
        response = await chat.send_message(user_message)
        
        # Save to chat history
        await db.chat_history.insert_one({
            "user_id": user["user_id"],
            "message": chat_msg.message,
            "response": response,
            "is_voice": chat_msg.is_voice,
            "timestamp": datetime.now(timezone.utc)
        })
        
        # Award points
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$inc": {"points": 2}}
        )
        
        return {
            "response": response,
            "timestamp": datetime.now(timezone.utc)
        }
    
    except Exception as e:
        logger.error(f"Chatbot error: {e}")
        # Fallback responses
        fallback_responses = {
            "rain": "It might rain today! Grab an umbrella and a light jacket just in case. Stay dry!",
            "cold": "Bundle up! It's cold out there. Wear layers and stay warm!",
            "hot": "It's going to be hot! Wear light clothes, use sunscreen, and drink plenty of water!",
            "sunny": "Beautiful sunny day! Perfect for outdoor activities. Don't forget your sunglasses!",
            "cloudy": "Cloudy skies today. Great weather for a walk or outdoor activities!",
            "default": "I'm here to help with weather questions! Ask me about outfit suggestions or activities!"
        }
        
        message_lower = chat_msg.message.lower()
        response_text = fallback_responses["default"]
        
        for key in fallback_responses:
            if key in message_lower:
                response_text = fallback_responses[key]
                break
        
        return {
            "response": response_text,
            "timestamp": datetime.now(timezone.utc)
        }

@api_router.get("/chatbot/history")
async def get_chat_history(
    request: Request,
    limit: int = 50,
    authorization: Optional[str] = Header(None)
):
    """Get chat history"""
    user = await get_current_user(request, authorization)
    
    history = await db.chat_history.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return history

# ================= ROOT ROUTES =================

@api_router.get("/")
async def root():
    return {"message": "Weather AI Pro API", "version": "1.0.0"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc)}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
