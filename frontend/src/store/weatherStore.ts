import { create } from 'zustand';

interface WeatherData {
  city: string;
  country: string;
  temperature: number;
  feels_like: number;
  temp_min: number;
  temp_max: number;
  humidity: number;
  wind_speed: number;
  condition: string;
  description: string;
  icon: string;
  sunrise: number;
  sunset: number;
  visibility: number;
  pressure: number;
  clouds: number;
  lat: number;
  lon: number;
}

interface WeatherState {
  currentWeather: WeatherData | null;
  forecast: any[];
  hourlyForecast: any[];
  airQuality: any | null;
  selectedCity: string | null;
  savedLocations: any[];
  setCurrentWeather: (weather: WeatherData | null) => void;
  setForecast: (forecast: any[]) => void;
  setHourlyForecast: (hourly: any[]) => void;
  setAirQuality: (aqi: any) => void;
  setSelectedCity: (city: string | null) => void;
  setSavedLocations: (locations: any[]) => void;
}

export const useWeatherStore = create<WeatherState>((set) => ({
  currentWeather: null,
  forecast: [],
  hourlyForecast: [],
  airQuality: null,
  selectedCity: null,
  savedLocations: [],
  setCurrentWeather: (currentWeather) => set({ currentWeather }),
  setForecast: (forecast) => set({ forecast }),
  setHourlyForecast: (hourlyForecast) => set({ hourlyForecast }),
  setAirQuality: (airQuality) => set({ airQuality }),
  setSelectedCity: (selectedCity) => set({ selectedCity }),
  setSavedLocations: (savedLocations) => set({ savedLocations }),
}));