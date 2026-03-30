import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useWeatherStore } from '../../src/store/weatherStore';
import api from '../../src/utils/api';
import { format } from 'date-fns';
import { getWeatherIcon } from '../../src/utils/weather';

const { width } = Dimensions.get('window');

export default function ForecastScreen() {
  const { currentWeather, forecast, hourlyForecast, setForecast, setHourlyForecast } =
    useWeatherStore();
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'daily' | 'hourly'>('daily');

  useEffect(() => {
    fetchForecast();
  }, [currentWeather]);

  const fetchForecast = async () => {
    if (!currentWeather) return;

    try {
      setLoading(true);
      const [dailyRes, hourlyRes] = await Promise.all([
        api.get(
          `/weather/forecast?lat=${currentWeather.lat}&lon=${currentWeather.lon}`
        ),
        api.get(
          `/weather/hourly?lat=${currentWeather.lat}&lon=${currentWeather.lon}`
        ),
      ]);

      setForecast(dailyRes.data.daily || []);
      setHourlyForecast(hourlyRes.data.hourly || []);
    } catch (error) {
      console.error('Error fetching forecast:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !currentWeather) {
    return (
      <LinearGradient colors={['#0f2027', '#203a43', '#2c5364']} style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2F80ED" />
          <Text style={styles.loadingText}>Loading forecast...</Text>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#0f2027', '#203a43', '#2c5364']} style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Weather Forecast</Text>
          <Text style={styles.location}>
            {currentWeather.city}, {currentWeather.country}
          </Text>
        </View>

        {/* View Mode Switcher */}
        <View style={styles.switcher}>
          <TouchableOpacity
            style={[
              styles.switcherButton,
              viewMode === 'daily' && styles.switcherButtonActive,
            ]}
            onPress={() => setViewMode('daily')}
          >
            <Text
              style={[
                styles.switcherText,
                viewMode === 'daily' && styles.switcherTextActive,
              ]}
            >
              7-Day Forecast
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.switcherButton,
              viewMode === 'hourly' && styles.switcherButtonActive,
            ]}
            onPress={() => setViewMode('hourly')}
          >
            <Text
              style={[
                styles.switcherText,
                viewMode === 'hourly' && styles.switcherTextActive,
              ]}
            >
              Hourly
            </Text>
          </TouchableOpacity>
        </View>

        {/* Forecast Cards */}
        {viewMode === 'daily' ? (
          <View style={styles.forecastContainer}>
            {forecast.map((day, index) => (
              <BlurView key={index} intensity={20} style={styles.forecastCard}>
                <Text style={styles.dayName}>
                  {index === 0
                    ? 'Today'
                    : format(new Date(day.dt * 1000), 'EEEE')}
                </Text>
                <Text style={styles.date}>
                  {format(new Date(day.dt * 1000), 'MMM d')}
                </Text>
                <Ionicons
                  name={getWeatherIcon(day.icon) as any}
                  size={40}
                  color="#fff"
                />
                <Text style={styles.forecastCondition}>{day.condition}</Text>
                <View style={styles.tempRange}>
                  <Text style={styles.tempHigh}>
                    {Math.round(day.temp_max)}°
                  </Text>
                  <Text style={styles.tempLow}>
                    {Math.round(day.temp_min)}°
                  </Text>
                </View>
                <View style={styles.forecastDetails}>
                  <View style={styles.detailItem}>
                    <Ionicons name="water" size={16} color="#2F80ED" />
                    <Text style={styles.detailText}>{day.humidity}%</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Ionicons name="rainy" size={16} color="#2F80ED" />
                    <Text style={styles.detailText}>
                      {Math.round(day.pop)}%
                    </Text>
                  </View>
                </View>
              </BlurView>
            ))}
          </View>
        ) : (
          <View style={styles.hourlyContainer}>
            {hourlyForecast.map((hour, index) => (
              <BlurView key={index} intensity={20} style={styles.hourlyCard}>
                <Text style={styles.hourTime}>
                  {format(new Date(hour.dt * 1000), 'h:mm a')}
                </Text>
                <Ionicons
                  name={getWeatherIcon(hour.icon) as any}
                  size={32}
                  color="#fff"
                />
                <Text style={styles.hourTemp}>
                  {Math.round(hour.temp)}°C
                </Text>
                <View style={styles.hourDetails}>
                  <Ionicons name="water" size={12} color="rgba(255,255,255,0.6)" />
                  <Text style={styles.hourDetailText}>{hour.humidity}%</Text>
                </View>
                <View style={styles.hourDetails}>
                  <Ionicons name="rainy" size={12} color="rgba(255,255,255,0.6)" />
                  <Text style={styles.hourDetailText}>
                    {Math.round(hour.pop)}%
                  </Text>
                </View>
              </BlurView>
            ))}
          </View>
        )}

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
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  location: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 8,
  },
  switcher: {
    flexDirection: 'row',
    marginHorizontal: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  switcherButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  switcherButtonActive: {
    backgroundColor: '#2F80ED',
  },
  switcherText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    fontWeight: '600',
  },
  switcherTextActive: {
    color: '#fff',
  },
  forecastContainer: {
    paddingHorizontal: 20,
  },
  forecastCard: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  dayName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  date: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
    marginBottom: 12,
  },
  forecastCondition: {
    fontSize: 16,
    color: '#fff',
    marginTop: 8,
    textTransform: 'capitalize',
  },
  tempRange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 16,
  },
  tempHigh: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  tempLow: {
    fontSize: 20,
    color: 'rgba(255,255,255,0.6)',
  },
  forecastDetails: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 20,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },
  hourlyContainer: {
    paddingHorizontal: 20,
  },
  hourlyCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hourTime: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    width: 80,
  },
  hourTemp: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    width: 60,
    textAlign: 'center',
  },
  hourDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hourDetailText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
  },
});