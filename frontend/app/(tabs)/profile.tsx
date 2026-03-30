import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useAuthStore } from '../../src/store/authStore';
import { useWeatherStore } from '../../src/store/weatherStore';
import { useRouter } from 'expo-router';
import api from '../../src/utils/api';

export default function ProfileScreen() {
  const { user, logout } = useAuthStore();
  const { savedLocations, setSavedLocations } = useWeatherStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [profileRes, locationsRes] = await Promise.all([
        api.get('/user/profile'),
        api.get('/locations'),
      ]);
      
      useAuthStore.getState().setUser(profileRes.data);
      setSavedLocations(locationsRes.data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post('/auth/logout');
              logout();
              router.replace('/(auth)/login');
            } catch (error) {
              console.error('Logout error:', error);
            }
          },
        },
      ]
    );
  };

  const deleteLocation = async (city: string) => {
    try {
      await api.delete(`/locations/${city}`);
      await fetchData();
      Alert.alert('Success', 'Location removed');
    } catch (error) {
      console.error('Error deleting location:', error);
      Alert.alert('Error', 'Failed to remove location');
    }
  };

  if (loading || !user) {
    return (
      <LinearGradient colors={['#0f2027', '#203a43', '#2c5364']} style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2F80ED" />
        </View>
      </LinearGradient>
    );
  }

  // Calculate level progress
  const getLevelProgress = () => {
    if (user.level === 'Beginner') {
      return (user.points / 200) * 100;
    } else if (user.level === 'Explorer') {
      return ((user.points - 200) / 300) * 100;
    } else {
      return 100;
    }
  };

  const getNextLevel = () => {
    if (user.level === 'Beginner') return 'Explorer';
    if (user.level === 'Explorer') return 'Weather Master';
    return 'Max Level';
  };

  const getPointsToNextLevel = () => {
    if (user.level === 'Beginner') return 200 - user.points;
    if (user.level === 'Explorer') return 500 - user.points;
    return 0;
  };

  return (
    <LinearGradient colors={['#0f2027', '#203a43', '#2c5364']} style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.profileHeader}>
            {user.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={40} color="#2F80ED" />
              </View>
            )}
            <View style={styles.profileInfo}>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.email}>{user.email}</Text>
            </View>
          </View>
        </View>

        {/* Gamification Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Progress</Text>

          <BlurView intensity={20} style={styles.levelCard}>
            <View style={styles.levelHeader}>
              <View style={styles.levelBadge}>
                <Ionicons name="trophy" size={32} color="#FDB813" />
              </View>
              <View>
                <Text style={styles.levelTitle}>{user.level}</Text>
                <Text style={styles.levelSubtitle}>
                  {getPointsToNextLevel() > 0
                    ? `${getPointsToNextLevel()} points to ${getNextLevel()}`
                    : 'Maximum level reached!'}
                </Text>
              </View>
            </View>

            <View style={styles.progressBar}>
              <View
                style={[styles.progressFill, { width: `${getLevelProgress()}%` }]}
              />
            </View>

            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Ionicons name="star" size={24} color="#FDB813" />
                <Text style={styles.statValue}>{user.points}</Text>
                <Text style={styles.statLabel}>Points</Text>
              </View>
              <View style={styles.statItem}>
                <Ionicons name="flame" size={24} color="#FF6B6B" />
                <Text style={styles.statValue}>{user.streak}</Text>
                <Text style={styles.statLabel}>Day Streak</Text>
              </View>
              <View style={styles.statItem}>
                <Ionicons name="location" size={24} color="#2F80ED" />
                <Text style={styles.statValue}>{savedLocations.length}</Text>
                <Text style={styles.statLabel}>Locations</Text>
              </View>
            </View>
          </BlurView>

          {/* Achievements */}
          <BlurView intensity={20} style={styles.achievementsCard}>
            <Text style={styles.cardTitle}>Achievements</Text>
            <View style={styles.achievements}>
              <View style={styles.achievementItem}>
                <View
                  style={[
                    styles.achievementIcon,
                    user.streak >= 7 && styles.achievementUnlocked,
                  ]}
                >
                  <Ionicons
                    name="calendar"
                    size={24}
                    color={user.streak >= 7 ? '#2F80ED' : '#666'}
                  />
                </View>
                <Text style={styles.achievementText}>7 Day Streak</Text>
              </View>
              <View style={styles.achievementItem}>
                <View
                  style={[
                    styles.achievementIcon,
                    user.points >= 100 && styles.achievementUnlocked,
                  ]}
                >
                  <Ionicons
                    name="star"
                    size={24}
                    color={user.points >= 100 ? '#FDB813' : '#666'}
                  />
                </View>
                <Text style={styles.achievementText}>100 Points</Text>
              </View>
              <View style={styles.achievementItem}>
                <View
                  style={[
                    styles.achievementIcon,
                    user.level === 'Weather Master' && styles.achievementUnlocked,
                  ]}
                >
                  <Ionicons
                    name="trophy"
                    size={24}
                    color={
                      user.level === 'Weather Master' ? '#FDB813' : '#666'
                    }
                  />
                </View>
                <Text style={styles.achievementText}>Weather Master</Text>
              </View>
              <View style={styles.achievementItem}>
                <View
                  style={[
                    styles.achievementIcon,
                    savedLocations.length >= 5 && styles.achievementUnlocked,
                  ]}
                >
                  <Ionicons
                    name="globe"
                    size={24}
                    color={savedLocations.length >= 5 ? '#2F80ED' : '#666'}
                  />
                </View>
                <Text style={styles.achievementText}>Explorer</Text>
              </View>
            </View>
          </BlurView>
        </View>

        {/* Saved Locations */}
        {savedLocations.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Saved Locations</Text>
            {savedLocations.map((location, index) => (
              <BlurView key={index} intensity={20} style={styles.locationCard}>
                <View style={styles.locationInfo}>
                  <Ionicons name="location" size={24} color="#2F80ED" />
                  <Text style={styles.locationText}>
                    {location.city}, {location.country}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => deleteLocation(location.city)}
                >
                  <Ionicons name="trash-outline" size={20} color="#FF6B6B" />
                </TouchableOpacity>
              </BlurView>
            ))}
          </View>
        )}

        {/* Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings</Text>

          <TouchableOpacity style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="notifications-outline" size={24} color="#2F80ED" />
              <Text style={styles.settingText}>Notifications</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="language-outline" size={24} color="#2F80ED" />
              <Text style={styles.settingText}>Language</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="moon-outline" size={24} color="#2F80ED" />
              <Text style={styles.settingText}>Dark Mode</Text>
            </View>
            <Text style={styles.settingValue}>On</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingItem} onPress={handleLogout}>
            <View style={styles.settingLeft}>
              <Ionicons name="log-out-outline" size={24} color="#FF6B6B" />
              <Text style={[styles.settingText, { color: '#FF6B6B' }]}>
                Logout
              </Text>
            </View>
          </TouchableOpacity>
        </View>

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
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    paddingTop: 60,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#2F80ED',
  },
  avatarPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#2F80ED',
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  email: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  levelCard: {
    padding: 20,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  levelBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(253, 184, 19, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  levelTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  levelSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  progressBar: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 4,
    marginBottom: 20,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2F80ED',
    borderRadius: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  achievementsCard: {
    padding: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  achievements: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  achievementItem: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 16,
  },
  achievementIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  achievementUnlocked: {
    backgroundColor: 'rgba(47, 128, 237, 0.2)',
    borderWidth: 2,
    borderColor: '#2F80ED',
  },
  achievementText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
  },
  locationCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  locationText: {
    fontSize: 16,
    color: '#fff',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingText: {
    fontSize: 16,
    color: '#fff',
  },
  settingValue: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
  },
});
