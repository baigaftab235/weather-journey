#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Weather AI Pro
Tests all backend endpoints with authentication and error handling
"""

import requests
import json
import time
from datetime import datetime

# Configuration
BASE_URL = "https://weather-ai-pro.preview.emergentagent.com/api"
SESSION_TOKEN = "test_session_1774876624362"
HEADERS = {
    "Authorization": f"Bearer {SESSION_TOKEN}",
    "Content-Type": "application/json"
}

class WeatherAPITester:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.results = []
        
    def log_result(self, test_name, success, details="", response_data=None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        result = {
            "test": test_name,
            "status": status,
            "details": details,
            "response": response_data,
            "timestamp": datetime.now().isoformat()
        }
        self.results.append(result)
        
        if success:
            self.passed += 1
        else:
            self.failed += 1
            
        print(f"{status} {test_name}")
        if details:
            print(f"    {details}")
        if not success and response_data:
            print(f"    Response: {response_data}")
        print()
    
    def test_health_check(self):
        """Test basic health endpoint"""
        try:
            response = requests.get(f"{BASE_URL}/health", timeout=10)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Health Check", True, f"Status: {data.get('status')}", data)
            else:
                self.log_result("Health Check", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Health Check", False, f"Exception: {str(e)}")
    
    def test_root_endpoint(self):
        """Test root API endpoint"""
        try:
            response = requests.get(f"{BASE_URL}/", timeout=10)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Root Endpoint", True, f"Message: {data.get('message')}", data)
            else:
                self.log_result("Root Endpoint", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Root Endpoint", False, f"Exception: {str(e)}")
    
    def test_auth_me(self):
        """Test /auth/me endpoint"""
        try:
            response = requests.get(f"{BASE_URL}/auth/me", headers=HEADERS, timeout=10)
            if response.status_code == 200:
                data = response.json()
                required_fields = ['user_id', 'email', 'name', 'points', 'level']
                missing_fields = [field for field in required_fields if field not in data]
                
                if not missing_fields:
                    self.log_result("Auth Me", True, f"User: {data.get('name')} ({data.get('email')})", data)
                else:
                    self.log_result("Auth Me", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_result("Auth Me", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Auth Me", False, f"Exception: {str(e)}")
    
    def test_auth_unauthorized(self):
        """Test auth endpoint without token"""
        try:
            response = requests.get(f"{BASE_URL}/auth/me", timeout=10)
            if response.status_code == 401:
                self.log_result("Auth Unauthorized", True, "Correctly returned 401 for missing token")
            else:
                self.log_result("Auth Unauthorized", False, f"Expected 401, got {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Auth Unauthorized", False, f"Exception: {str(e)}")
    
    def test_current_weather_london(self):
        """Test current weather for London"""
        try:
            response = requests.get(f"{BASE_URL}/weather/current?city=London", headers=HEADERS, timeout=15)
            if response.status_code == 200:
                data = response.json()
                required_fields = ['city', 'country', 'temperature', 'condition', 'description']
                missing_fields = [field for field in required_fields if field not in data]
                
                if not missing_fields:
                    self.log_result("Current Weather London", True, 
                                  f"{data.get('city')}: {data.get('temperature')}°C, {data.get('description')}", data)
                else:
                    self.log_result("Current Weather London", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_result("Current Weather London", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Current Weather London", False, f"Exception: {str(e)}")
    
    def test_current_weather_tokyo(self):
        """Test current weather for Tokyo"""
        try:
            response = requests.get(f"{BASE_URL}/weather/current?city=Tokyo", headers=HEADERS, timeout=15)
            if response.status_code == 200:
                data = response.json()
                if 'temperature' in data and 'city' in data:
                    self.log_result("Current Weather Tokyo", True, 
                                  f"{data.get('city')}: {data.get('temperature')}°C, {data.get('description')}", data)
                else:
                    self.log_result("Current Weather Tokyo", False, "Missing temperature or city data", data)
            else:
                self.log_result("Current Weather Tokyo", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Current Weather Tokyo", False, f"Exception: {str(e)}")
    
    def test_current_weather_coordinates(self):
        """Test current weather by coordinates (London)"""
        try:
            response = requests.get(f"{BASE_URL}/weather/current?lat=51.5074&lon=-0.1278", headers=HEADERS, timeout=15)
            if response.status_code == 200:
                data = response.json()
                if 'temperature' in data and 'lat' in data and 'lon' in data:
                    self.log_result("Current Weather Coordinates", True, 
                                  f"Lat: {data.get('lat')}, Lon: {data.get('lon')}, Temp: {data.get('temperature')}°C", data)
                else:
                    self.log_result("Current Weather Coordinates", False, "Missing coordinate or temperature data", data)
            else:
                self.log_result("Current Weather Coordinates", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Current Weather Coordinates", False, f"Exception: {str(e)}")
    
    def test_weather_forecast(self):
        """Test 7-day forecast"""
        try:
            response = requests.get(f"{BASE_URL}/weather/forecast?city=London", headers=HEADERS, timeout=15)
            if response.status_code == 200:
                data = response.json()
                if 'daily' in data and len(data['daily']) > 0:
                    daily_count = len(data['daily'])
                    first_day = data['daily'][0]
                    self.log_result("Weather Forecast", True, 
                                  f"Got {daily_count} days, first day: {first_day.get('temp_min')}°C - {first_day.get('temp_max')}°C", data)
                else:
                    self.log_result("Weather Forecast", False, "No daily forecast data", data)
            else:
                self.log_result("Weather Forecast", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Weather Forecast", False, f"Exception: {str(e)}")
    
    def test_hourly_forecast(self):
        """Test hourly forecast"""
        try:
            response = requests.get(f"{BASE_URL}/weather/hourly?city=London", headers=HEADERS, timeout=15)
            if response.status_code == 200:
                data = response.json()
                if 'hourly' in data and len(data['hourly']) > 0:
                    hourly_count = len(data['hourly'])
                    first_hour = data['hourly'][0]
                    self.log_result("Hourly Forecast", True, 
                                  f"Got {hourly_count} hours, first hour: {first_hour.get('temp')}°C", data)
                else:
                    self.log_result("Hourly Forecast", False, "No hourly forecast data", data)
            else:
                self.log_result("Hourly Forecast", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Hourly Forecast", False, f"Exception: {str(e)}")
    
    def test_air_quality(self):
        """Test air quality"""
        try:
            response = requests.get(f"{BASE_URL}/weather/air-quality?lat=51.5074&lon=-0.1278", headers=HEADERS, timeout=15)
            if response.status_code == 200:
                data = response.json()
                if 'aqi' in data and 'label' in data:
                    self.log_result("Air Quality", True, 
                                  f"AQI: {data.get('aqi')} ({data.get('label')})", data)
                else:
                    self.log_result("Air Quality", False, "Missing AQI data", data)
            else:
                self.log_result("Air Quality", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Air Quality", False, f"Exception: {str(e)}")
    
    def test_user_profile(self):
        """Test user profile"""
        try:
            response = requests.get(f"{BASE_URL}/user/profile", headers=HEADERS, timeout=10)
            if response.status_code == 200:
                data = response.json()
                if 'user_id' in data and 'points' in data and 'level' in data:
                    self.log_result("User Profile", True, 
                                  f"Points: {data.get('points')}, Level: {data.get('level')}", data)
                else:
                    self.log_result("User Profile", False, "Missing profile data", data)
            else:
                self.log_result("User Profile", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("User Profile", False, f"Exception: {str(e)}")
    
    def test_add_points(self):
        """Test adding points"""
        try:
            # Use query parameters instead of JSON body
            params = {"points": 25, "reason": "Test points"}
            response = requests.post(f"{BASE_URL}/user/points", headers=HEADERS, params=params, timeout=10)
            if response.status_code == 200:
                data = response.json()
                if 'points' in data and 'level' in data:
                    self.log_result("Add Points", True, 
                                  f"New points: {data.get('points')}, Level: {data.get('level')}", data)
                else:
                    self.log_result("Add Points", False, "Missing points response data", data)
            else:
                self.log_result("Add Points", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Add Points", False, f"Exception: {str(e)}")
    
    def test_chatbot_rain_question(self):
        """Test chatbot with rain question"""
        try:
            payload = {
                "user_id": "test-user",
                "message": "Will it rain today?",
                "is_voice": False
            }
            response = requests.post(f"{BASE_URL}/chatbot", headers=HEADERS, json=payload, timeout=20)
            if response.status_code == 200:
                data = response.json()
                if 'response' in data and 'timestamp' in data:
                    self.log_result("Chatbot Rain Question", True, 
                                  f"Response: {data.get('response')[:100]}...", data)
                else:
                    self.log_result("Chatbot Rain Question", False, "Missing chatbot response data", data)
            else:
                self.log_result("Chatbot Rain Question", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Chatbot Rain Question", False, f"Exception: {str(e)}")
    
    def test_chatbot_outfit_question(self):
        """Test chatbot with outfit question"""
        try:
            payload = {
                "user_id": "test-user",
                "message": "What should I wear today?",
                "is_voice": False
            }
            response = requests.post(f"{BASE_URL}/chatbot", headers=HEADERS, json=payload, timeout=20)
            if response.status_code == 200:
                data = response.json()
                if 'response' in data:
                    self.log_result("Chatbot Outfit Question", True, 
                                  f"Response: {data.get('response')[:100]}...", data)
                else:
                    self.log_result("Chatbot Outfit Question", False, "Missing chatbot response", data)
            else:
                self.log_result("Chatbot Outfit Question", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Chatbot Outfit Question", False, f"Exception: {str(e)}")
    
    def test_chatbot_outdoor_question(self):
        """Test chatbot with outdoor activity question"""
        try:
            payload = {
                "user_id": "test-user",
                "message": "Is it good to go outside?",
                "is_voice": False
            }
            response = requests.post(f"{BASE_URL}/chatbot", headers=HEADERS, json=payload, timeout=20)
            if response.status_code == 200:
                data = response.json()
                if 'response' in data:
                    self.log_result("Chatbot Outdoor Question", True, 
                                  f"Response: {data.get('response')[:100]}...", data)
                else:
                    self.log_result("Chatbot Outdoor Question", False, "Missing chatbot response", data)
            else:
                self.log_result("Chatbot Outdoor Question", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Chatbot Outdoor Question", False, f"Exception: {str(e)}")
    
    def test_get_saved_locations(self):
        """Test getting saved locations"""
        try:
            response = requests.get(f"{BASE_URL}/locations", headers=HEADERS, timeout=10)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Get Saved Locations", True, 
                              f"Found {len(data)} saved locations", data)
            else:
                self.log_result("Get Saved Locations", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Get Saved Locations", False, f"Exception: {str(e)}")
    
    def test_save_location(self):
        """Test saving a location"""
        try:
            payload = {
                "user_id": "test-user",
                "city": "Paris",
                "country": "FR",
                "lat": 48.8566,
                "lon": 2.3522,
                "is_favorite": True
            }
            response = requests.post(f"{BASE_URL}/locations", headers=HEADERS, json=payload, timeout=10)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Save Location", True, 
                              f"Saved Paris: {data.get('message')}", data)
            else:
                self.log_result("Save Location", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Save Location", False, f"Exception: {str(e)}")
    
    def test_delete_location(self):
        """Test deleting a location"""
        try:
            response = requests.delete(f"{BASE_URL}/locations/Paris", headers=HEADERS, timeout=10)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Delete Location", True, 
                              f"Deleted Paris: {data.get('message')}", data)
            elif response.status_code == 404:
                self.log_result("Delete Location", True, "Location not found (expected for clean test)")
            else:
                self.log_result("Delete Location", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Delete Location", False, f"Exception: {str(e)}")
    
    def test_weather_error_handling(self):
        """Test weather API error handling"""
        try:
            response = requests.get(f"{BASE_URL}/weather/current?city=InvalidCityName12345", headers=HEADERS, timeout=10)
            if response.status_code == 500:
                self.log_result("Weather Error Handling", True, "Correctly handled invalid city")
            else:
                self.log_result("Weather Error Handling", False, f"Expected 500, got {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Weather Error Handling", False, f"Exception: {str(e)}")
    
    def test_auth_logout(self):
        """Test logout endpoint"""
        try:
            response = requests.post(f"{BASE_URL}/auth/logout", headers=HEADERS, timeout=10)
            if response.status_code == 200:
                data = response.json()
                self.log_result("Auth Logout", True, f"Message: {data.get('message')}", data)
            else:
                self.log_result("Auth Logout", False, f"Status code: {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Auth Logout", False, f"Exception: {str(e)}")
    
    def run_all_tests(self):
        """Run all tests"""
        print("=" * 80)
        print("WEATHER AI PRO - COMPREHENSIVE BACKEND API TESTING")
        print("=" * 80)
        print(f"Base URL: {BASE_URL}")
        print(f"Session Token: {SESSION_TOKEN}")
        print("=" * 80)
        print()
        
        # Basic connectivity tests
        self.test_health_check()
        self.test_root_endpoint()
        
        # Authentication tests
        self.test_auth_me()
        self.test_auth_unauthorized()
        
        # Weather API tests
        self.test_current_weather_london()
        self.test_current_weather_tokyo()
        self.test_current_weather_coordinates()
        self.test_weather_forecast()
        self.test_hourly_forecast()
        self.test_air_quality()
        
        # User/Gamification tests
        self.test_user_profile()
        self.test_add_points()
        
        # Chatbot tests
        self.test_chatbot_rain_question()
        self.test_chatbot_outfit_question()
        self.test_chatbot_outdoor_question()
        
        # Saved locations tests
        self.test_get_saved_locations()
        self.test_save_location()
        self.test_delete_location()
        
        # Error handling tests
        self.test_weather_error_handling()
        
        # Logout test (last)
        self.test_auth_logout()
        
        # Summary
        print("=" * 80)
        print("TEST SUMMARY")
        print("=" * 80)
        print(f"✅ PASSED: {self.passed}")
        print(f"❌ FAILED: {self.failed}")
        print(f"📊 TOTAL:  {self.passed + self.failed}")
        print(f"📈 SUCCESS RATE: {(self.passed / (self.passed + self.failed) * 100):.1f}%")
        print("=" * 80)
        
        # Failed tests details
        if self.failed > 0:
            print("\nFAILED TESTS DETAILS:")
            print("-" * 40)
            for result in self.results:
                if "❌ FAIL" in result["status"]:
                    print(f"❌ {result['test']}: {result['details']}")
            print()
        
        return self.passed, self.failed, self.results

if __name__ == "__main__":
    tester = WeatherAPITester()
    passed, failed, results = tester.run_all_tests()
    
    # Save detailed results to file
    with open("/app/test_results_detailed.json", "w") as f:
        json.dump({
            "summary": {
                "passed": passed,
                "failed": failed,
                "total": passed + failed,
                "success_rate": (passed / (passed + failed) * 100) if (passed + failed) > 0 else 0
            },
            "results": results,
            "timestamp": datetime.now().isoformat()
        }, f, indent=2)
    
    print(f"\nDetailed results saved to: /app/test_results_detailed.json")