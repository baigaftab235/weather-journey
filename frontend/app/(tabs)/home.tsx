import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useAuthStore } from '../../src/store/authStore';
import { useWeatherStore } from '../../src/store/weatherStore';
import api from '../../src/utils/api';
import {
  getBackgroundGradient,
  getOutfitRecommendation,
  getActivitySuggestion,
  formatTime,
  isNightTime,
  getWeatherIcon,
} from '../../src/utils/weather';
import { getCurrentLocation } from '../../src/utils/permissions';
import { format } from 'date-fns';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const { user } = useAuthStore();
  const { currentWeather, setCurrentWeather, setAirQuality } = useWeatherStore();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update time every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchWeather = useCallback(async (city?: string) => {
    try {
      setLoading(true);
      let response;
      
      if (city) {
        response = await api.get(`/weather/current?city=${city}`);
      } else {
        // Get current location
        const location = await getCurrentLocation();
        if (location) {
          response = await api.get(
            `/weather/current?lat=${location.latitude}&lon=${location.longitude}`
          );
        } else {
          // Fallback to default city
          response = await api.get('/weather/current?city=London');
        }
      }

      setCurrentWeather(response.data);

      // Fetch air quality
      try {
        const aqiResponse = await api.get(
          `/weather/air-quality?lat=${response.data.lat}&lon=${response.data.lon}`
        );
        setAirQuality(aqiResponse.data);
      } catch (err) {
        console.log('AQI not available');
      }

      // Award points for checking weather
      await api.post('/user/points', { points: 1, reason: 'checked_weather' });
    } catch (error) {
      console.error('Error fetching weather:', error);
      Alert.alert('Error', 'Failed to fetch weather data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchWeather(currentWeather?.city);
    setRefreshing(false);
  }, [currentWeather]);

  const handleSearch = () => {
    if (searchQuery.trim()) {
      fetchWeather(searchQuery.trim());
      setShowSearch(false);
      setSearchQuery('');
    }
  };

  if (loading && !currentWeather) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2F80ED" />
        <Text style={styles.loadingText}>Loading weather...</Text>
      </View>
    );
  }

  if (!currentWeather) {
    return null;
  }

  const isNight = isNightTime(
    Math.floor(Date.now() / 1000),
    currentWeather.sunrise,
    currentWeather.sunset
  );
  const gradientColors = getBackgroundGradient(currentWeather.condition, isNight);
  const outfitRecommendation = getOutfitRecommendation(
    currentWeather.temperature,
    currentWeather.condition
  );
  const activitySuggestion = getActivitySuggestion(
    currentWeather.temperature,
    currentWeather.condition
  );

  return (
    <LinearGradient colors={gradientColors} style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#fff"
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0]}!</Text>
            <Text style={styles.date}>{format(currentTime, 'EEEE, MMMM d')}</Text>
            <Text style={styles.time}>{format(currentTime, 'h:mm a')}</Text>
          </View>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => setShowSearch(!showSearch)}
          >
            <Ionicons name="search" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        {showSearch && (
          <BlurView intensity={20} style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search city..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              autoFocus
            />
            <TouchableOpacity onPress={handleSearch}>
              <Ionicons name="arrow-forward" size={24} color="#2F80ED" />
            </TouchableOpacity>
          </BlurView>
        )}

        {/* Main Weather */}
        <View style={styles.mainWeather}>
          <Text style={styles.location}>
            <Ionicons name="location" size={20} color="#fff" />
            {currentWeather.city}, {currentWeather.country}
          </Text>
          <Ionicons
            name={getWeatherIcon(currentWeather.icon) as any}
            size={120}
            color="#fff"
          />
          <Text style={styles.temperature}>
            {Math.round(currentWeather.temperature)}°C
          </Text>
          <Text style={styles.condition}>{currentWeather.description}</Text>
          <Text style={styles.feelsLike}>
            Feels like {Math.round(currentWeather.feels_like)}°C
          </Text>
        </View>

        {/* Weather Cards */}
        <View style={styles.cardsContainer}>
          <BlurView intensity={15} style={styles.card}>
            <Ionicons name="water" size={32} color="#2F80ED" />
            <Text style={styles.cardValue}>{currentWeather.humidity}%</Text>
            <Text style={styles.cardLabel}>Humidity</Text>
          </BlurView>

          <BlurView intensity={15} style={styles.card}>
            <Ionicons name="speedometer" size={32} color="#2F80ED" />
            <Text style={styles.cardValue}>{currentWeather.wind_speed}m/s</Text>
            <Text style={styles.cardLabel}>Wind</Text>
          </BlurView>

          <BlurView intensity={15} style={styles.card}>
            <Ionicons name="eye" size={32} color="#2F80ED" />
            <Text style={styles.cardValue}>{currentWeather.visibility}km</Text>
            <Text style={styles.cardLabel}>Visibility</Text>
          </BlurView>

          <BlurView intensity={15} style={styles.card}>
            <Ionicons name="cloud" size={32} color="#2F80ED" />
            <Text style={styles.cardValue}>{currentWeather.pressure}hPa</Text>
            <Text style={styles.cardLabel}>Pressure</Text>
          </BlurView>
        </View>

        {/* Sunrise/Sunset */}
        <BlurView intensity={20} style={styles.sunCard}>
          <View style={styles.sunInfo}>
            <Ionicons name="sunny" size={32} color="#FDB813" />
            <View>
              <Text style={styles.sunLabel}>Sunrise</Text>
              <Text style={styles.sunTime}>
                {formatTime(currentWeather.sunrise, currentWeather.timezone)}
              </Text>
            </View>
          </View>
          <View style={styles.sunInfo}>
            <Ionicons name="moon" size={32} color="#FDB813" />
            <View>
              <Text style={styles.sunLabel}>Sunset</Text>
              <Text style={styles.sunTime}>
                {formatTime(currentWeather.sunset, currentWeather.timezone)}
              </Text>
            </View>
          </View>
        </BlurView>

        {/* Outfit Recommendation */}
        <BlurView intensity={20} style={styles.recommendationCard}>
          <View style={styles.recommendationHeader}>
            <Ionicons name="shirt" size={24} color="#2F80ED" />
            <Text style={styles.recommendationTitle}>What to Wear</Text>
          </View>
          <Text style={styles.recommendationText}>{outfitRecommendation}</Text>
        </BlurView>

        {/* Activity Suggestion */}
        <BlurView intensity={20} style={styles.recommendationCard}>
          <View style={styles.recommendationHeader}>
            <Ionicons name="walk" size={24} color="#2F80ED" />
            <Text style={styles.recommendationTitle}>Today's Tip</Text>
          </View>
          <Text style={styles.recommendationText}>{activitySuggestion}</Text>
        </BlurView>

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f2027',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingTop: 60,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  date: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  time: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  searchButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 12,
    borderRadius: 25,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    marginRight: 8,
  },
  mainWeather: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  location: {
    fontSize: 20,
    color: '#fff',
    marginBottom: 20,
  },
  temperature: {
    fontSize: 72,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 20,
  },
  condition: {
    fontSize: 24,
    color: '#fff',
    textTransform: 'capitalize',
    marginTop: 8,
  },
  feelsLike: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  cardsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 20,
  },
  card: {
    width: (width - 60) / 2,
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    alignItems: 'center',
  },
  cardValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 12,
  },
  cardLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  sunCard: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 20,
    marginTop: 20,
    padding: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  sunInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sunLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
  sunTime: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginTop: 4,
  },
  recommendationCard: {
    marginHorizontal: 20,
    marginTop: 20,
    padding: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  recommendationTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 12,
  },
  recommendationText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.9)',
    lineHeight: 22,
  },
});