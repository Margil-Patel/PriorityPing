import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Colors } from '../theme/colors';
import { useNavigationStore } from './navigationHelper';

// Screens
import SplashScreen from '../screens/SplashScreen';
import AuthScreen from '../screens/AuthScreen';
import GroupSelectScreen from '../screens/GroupSelectScreen';
import DashboardScreen from '../screens/DashboardScreen';
import PreferencesScreen from '../screens/PreferencesScreen';

export default function AppNavigator() {
  const currentScreen = useNavigationStore((state) => state.currentScreen);

  const renderScreen = () => {
    switch (currentScreen) {
      case 'Splash':
        return <SplashScreen />;
      case 'Auth':
        return <AuthScreen />;
      case 'GroupSelect':
        return <GroupSelectScreen />;
      case 'Main':
        return <DashboardScreen />;
      case 'Preferences':
        return <PreferencesScreen />;
      default:
        return <AuthScreen />;
    }
  };

  return (
    <View style={styles.container}>
      {renderScreen()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
});
