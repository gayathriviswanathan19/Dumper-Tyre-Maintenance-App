// services/api.js
// Central Axios API instance - all HTTP calls go through this

import axios from 'axios';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
const apiHost =
  Platform.OS === 'android' && !Device.isDevice
    ? '10.0.2.2'
    : expoHost || (Platform.OS === 'web' ? 'localhost' : undefined);
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ||
  (apiHost ? `http://${apiHost}:5000/api` : undefined);

const api = axios.create({
  ...(BASE_URL ? { baseURL: BASE_URL } : {}),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (!BASE_URL) {
    return Promise.reject(new Error(
      'Cannot determine the backend address. Set EXPO_PUBLIC_API_URL to the computer-reachable API URL.',
    ));
  }
  return config;
});

export default api;
