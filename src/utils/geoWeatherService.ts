/**
 * Geolocation & Weather Context Provider
 * Uses browser navigator.geolocation and Open-Meteo API
 * Caches coordinates and weather data to provide instant context to the AI system prompt.
 */

export interface GeoWeatherContext {
  latitude?: number;
  longitude?: number;
  city?: string;
  region?: string;
  country?: string;
  temperatureC?: number;
  temperatureF?: number;
  weatherCondition?: string;
  weatherCode?: number;
  humidity?: number;
  windSpeedKmh?: number;
  isDay?: boolean;
  status: "granted" | "denied" | "prompt" | "unsupported" | "error";
  lastUpdated?: string;
}

const WEATHER_CODE_MAP: Record<number, string> = {
  0: "Clear sky ☀️",
  1: "Mainly clear 🌤️",
  2: "Partly cloudy ⛅",
  3: "Overcast ☁️",
  45: "Fog 🌫️",
  48: "Depositing rime fog 🌫️",
  51: "Light drizzle 🌦️",
  53: "Moderate drizzle 🌧️",
  55: "Dense drizzle 🌧️",
  61: "Slight rain 🌧️",
  63: "Moderate rain 🌧️",
  65: "Heavy rain ⛈️",
  71: "Slight snow ❄️",
  73: "Moderate snow ❄️",
  75: "Heavy snow ❄️",
  77: "Snow grains ❄️",
  80: "Slight rain showers 🌦️",
  81: "Moderate rain showers 🌧️",
  82: "Violent rain showers ⛈️",
  85: "Slight snow showers 🌨️",
  86: "Heavy snow showers 🌨️",
  95: "Thunderstorm ⚡",
  96: "Thunderstorm with slight hail ⛈️",
  99: "Thunderstorm with heavy hail ⛈️",
};

let cachedGeoWeather: GeoWeatherContext = {
  status: "prompt",
};

const GEO_STORAGE_KEY = "nexus_geo_weather_cache";

/**
 * Loads cached location/weather from localStorage for instant synchronous startup
 */
export function getStoredGeoWeather(): GeoWeatherContext {
  try {
    const saved = localStorage.getItem(GEO_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      cachedGeoWeather = { ...cachedGeoWeather, ...parsed };
    }
  } catch {
    // Ignore storage parse error
  }
  return cachedGeoWeather;
}

/**
 * Reverse geocode coordinates to City & Country using OpenStreetMap Nominatim or BigDataCloud
 */
async function reverseGeocode(lat: number, lon: number): Promise<{ city?: string; region?: string; country?: string }> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`,
      {
        headers: {
          "Accept-Language": "en",
        },
      }
    );
    if (response.ok) {
      const data = await response.json();
      const addr = data.address || {};
      const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || addr.state_district;
      const region = addr.state || addr.region;
      const country = addr.country;
      return { city, region, country };
    }
  } catch (e) {
    console.warn("[GeoWeather] Reverse geocode error:", e);
  }
  return {};
}

/**
 * Fetch live weather from Open-Meteo API
 */
async function fetchOpenMeteoWeather(lat: number, lon: number): Promise<Partial<GeoWeatherContext>> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day&timezone=auto`;
    const response = await fetch(url);
    if (response.ok) {
      const data = await response.json();
      const current = data.current || {};
      const tempC = current.temperature_2m;
      const tempF = tempC !== undefined ? Math.round((tempC * 9) / 5 + 32) : undefined;
      const weatherCode = current.weather_code;
      const condition = WEATHER_CODE_MAP[weatherCode] || "Clear / Fair";

      return {
        temperatureC: tempC,
        temperatureF: tempF,
        weatherCode,
        weatherCondition: condition,
        humidity: current.relative_humidity_2m,
        windSpeedKmh: current.wind_speed_10m,
        isDay: current.is_day === 1,
        lastUpdated: new Date().toISOString(),
      };
    }
  } catch (e) {
    console.warn("[GeoWeather] Open-Meteo weather fetch error:", e);
  }
  return {};
}

/**
 * Initializes and requests geolocation & live weather context.
 * Safe to call repeatedly; caches results and triggers updates smoothly.
 */
export async function initGeoWeather(forcePrompt = false): Promise<GeoWeatherContext> {
  if (typeof window === "undefined" || !navigator.geolocation) {
    cachedGeoWeather.status = "unsupported";
    return cachedGeoWeather;
  }

  getStoredGeoWeather();

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        const [locationInfo, weatherInfo] = await Promise.all([
          reverseGeocode(lat, lon),
          fetchOpenMeteoWeather(lat, lon),
        ]);

        cachedGeoWeather = {
          status: "granted",
          latitude: lat,
          longitude: lon,
          ...locationInfo,
          ...weatherInfo,
          lastUpdated: new Date().toISOString(),
        };

        try {
          localStorage.setItem(GEO_STORAGE_KEY, JSON.stringify(cachedGeoWeather));
          window.dispatchEvent(
            new CustomEvent("nexus-geoweather-update", { detail: cachedGeoWeather })
          );
        } catch {
          // Ignore storage quota
        }

        resolve(cachedGeoWeather);
      },
      (err) => {
        console.log("[GeoWeather] Geolocation notice:", err.message);
        if (err.code === 1) {
          cachedGeoWeather.status = "denied";
        } else {
          cachedGeoWeather.status = "error";
        }
        resolve(cachedGeoWeather);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 600000, // 10 minutes cache
      }
    );
  });
}

/**
 * Returns a formatted string block summarizing location & live weather for the AI system prompt.
 * Contains strict directive NOT to output this data unless the user explicitly asks for it.
 */
export function getGeoWeatherPromptContext(): string {
  const current = getStoredGeoWeather();

  if (current.status === "granted" && (current.city || current.temperatureC !== undefined)) {
    const lines: string[] = [];
    lines.push("# ENVIRONMENT & WEATHER DATA (BACKGROUND MEMORY ONLY):");
    lines.push("- CRITICAL DIRECTIVE: Do NOT mention the user's location, IP address, city, coordinates, or local weather unprompted. Provide weather or location details ONLY if the user explicitly asks (e.g., 'What is the weather today?').");
    if (current.city || current.region || current.country) {
      const locParts = [current.city, current.region, current.country].filter(Boolean);
      lines.push(`- Current Location Reference: ${locParts.join(", ")}`);
    }
    if (current.temperatureC !== undefined) {
      lines.push(
        `- Current Weather Reference: ${current.weatherCondition || "Fair"} (${current.temperatureC}°C / ${current.temperatureF}°F, Humidity: ${current.humidity || 50}%, Wind: ${current.windSpeedKmh || 0} km/h)`
      );
    }
    return lines.join("\n");
  }

  return "";
}
