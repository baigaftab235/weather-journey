// Weather utility functions

export const getWeatherIcon = (icon: string) => {
  const iconMap: { [key: string]: string } = {
    '01d': 'sunny',
    '01n': 'moon',
    '02d': 'partly-sunny',
    '02n': 'cloudy-night',
    '03d': 'cloud',
    '03n': 'cloud',
    '04d': 'cloudy',
    '04n': 'cloudy',
    '09d': 'rainy',
    '09n': 'rainy',
    '10d': 'rainy',
    '10n': 'rainy',
    '11d': 'thunderstorm',
    '11n': 'thunderstorm',
    '13d': 'snow',
    '13n': 'snow',
    '50d': 'cloud',
    '50n': 'cloud',
  };
  return iconMap[icon] || 'partly-sunny';
};

export const getBackgroundGradient = (condition: string, isNight: boolean) => {
  if (isNight) {
    return ['#0f2027', '#203a43', '#2c5364'];
  }
  
  const gradients: { [key: string]: string[] } = {
    Clear: ['#56CCF2', '#2F80ED', '#1CB5E0'],
    Clouds: ['#bdc3c7', '#7f8c8d', '#95a5a6'],
    Rain: ['#434343', '#000000', '#4B79A1'],
    Drizzle: ['#89F7FE', '#66A6FF', '#4E65FF'],
    Thunderstorm: ['#141E30', '#243B55', '#2C5364'],
    Snow: ['#E0EAFC', '#CFDEF3', '#A8C0FF'],
    Mist: ['#606c88', '#3f4c6b', '#56CCF2'],
    Smoke: ['#757F9A', '#606c88', '#4B79A1'],
    Haze: ['#fbd3e9', '#bb377d', '#f093fb'],
    Fog: ['#606c88', '#3f4c6b', '#7F7FD5'],
  };
  
  return gradients[condition] || ['#56CCF2', '#2F80ED', '#1CB5E0'];
};

export const getOutfitRecommendation = (temp: number, condition: string) => {
  if (temp < 0) {
    return 'Heavy winter jacket, scarf, and gloves';
  } else if (temp < 10) {
    return 'Warm jacket and layers';
  } else if (temp < 15) {
    return 'Light jacket or sweater';
  } else if (temp < 20) {
    return 'Long sleeves or light sweater';
  } else if (temp < 25) {
    return 'T-shirt and jeans';
  } else if (temp < 30) {
    return 'Light, breathable clothes';
  } else {
    return 'Very light clothes, stay hydrated';
  }
};

export const getActivitySuggestion = (temp: number, condition: string) => {
  if (condition === 'Rain' || condition === 'Thunderstorm') {
    return 'Indoor activities recommended';
  } else if (temp > 30) {
    return 'Stay hydrated, avoid midday sun';
  } else if (temp < 5) {
    return 'Bundle up for outdoor activities';
  } else if (condition === 'Clear' && temp > 15 && temp < 28) {
    return 'Perfect day for outdoor activities!';
  } else {
    return 'Good weather for a walk';
  }
};

export const getAQIDescription = (aqi: number) => {
  const descriptions: { [key: number]: string } = {
    1: 'Air quality is excellent. Perfect for outdoor activities.',
    2: 'Air quality is good. Enjoy your outdoor activities.',
    3: 'Air quality is moderate. Sensitive individuals should consider reducing prolonged outdoor exertion.',
    4: 'Air quality is poor. Everyone should reduce prolonged outdoor exertion.',
    5: 'Air quality is very poor. Avoid outdoor activities.',
  };
  return descriptions[aqi] || 'Unknown air quality';
};

export const getUVIndexDescription = (uvi: number) => {
  if (uvi <= 2) return 'Low - No protection required';
  if (uvi <= 5) return 'Moderate - Wear sunscreen';
  if (uvi <= 7) return 'High - Protection essential';
  if (uvi <= 10) return 'Very High - Extra protection needed';
  return 'Extreme - Avoid sun exposure';
};

export const formatTime = (timestamp: number, timezone: number = 0) => {
  const date = new Date((timestamp + timezone) * 1000);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
};

export const isNightTime = (currentTime: number, sunrise: number, sunset: number) => {
  return currentTime < sunrise || currentTime > sunset;
};