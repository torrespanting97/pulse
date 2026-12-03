/*
  Pulso — Firmware universal ESP32
  Un solo sketch para cualquier relevador físico: pluma, locker, cargador EV.
  Configura solo DEVICE_ID / WiFi / broker. El resto llega por MQTT.

  Flujo:  backend --MQTT--> pulso/{DEVICE_ID}/cmd  {"action":"PULSE"|"TIMER"|"OFF", "pulseMs":1500, "durationSec":15, ...}
  Librerías (Arduino IDE > Library Manager): PubSubClient, ArduinoJson
  Placa: ESP32 Dev Module. Relay en GPIO 26 (activo en HIGH, cambia RELAY_ACTIVE_HIGH si tu módulo es activo en LOW).
*/
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// ---- CONFIGURA AQUÍ (o por WiFiManager / variables en tu fork) ----
#define WIFI_SSID       "TU_WIFI"
#define WIFI_PASSWORD   "TU_PASSWORD"
#define MQTT_BROKER     "broker.hivemq.com"
#define MQTT_PORT       1883
#define DEVICE_ID       "PLAZA-OUT-01"   // Debe coincidir con la clave en config/devices.json
#define RELAY_PIN       26
#define LED_PIN         2
#define RELAY_ACTIVE_HIGH true
#define DEFAULT_PULSE_MS 1500

WiFiClient espClient;
PubSubClient mqtt(espClient);
String topicCmd;
unsigned long timerOffAt = 0;
bool timerActive = false;

void setRelay(bool on) {
  digitalWrite(RELAY_PIN, on ? (RELAY_ACTIVE_HIGH ? HIGH : LOW) : (RELAY_ACTIVE_HIGH ? LOW : HIGH));
  digitalWrite(LED_PIN, on ? HIGH : LOW);
  Serial.printf("[pulso] relay %s\n", on ? "ON" : "OFF");
}

void onMessage(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<512> doc;
  if (deserializeJson(doc, payload, length)) { Serial.println("[pulso] JSON inválido"); return; }
  String action = doc["action"] | "";
  long pulseMs = doc["pulseMs"] | DEFAULT_PULSE_MS;
  long durationSec = doc["durationSec"] | 0;
  Serial.printf("[pulso] cmd %s pulseMs=%ld durationSec=%ld ref=%s\n",
    action.c_str(), pulseMs, durationSec, (const char*)(doc["numericRef"] | ""));

  if (action == "PULSE") {
    setRelay(true); delay(pulseMs); setRelay(false);
  } else if (action == "TIMER") {
    setRelay(true);
    timerActive = true;
    timerOffAt = millis() + (unsigned long)durationSec * 1000UL;
  } else if (action == "OFF") {
    timerActive = false; setRelay(false);
  }
}

void reconnect() {
  while (!mqtt.connected()) {
    Serial.print("[pulso] conectando MQTT... ");
    if (mqtt.connect(DEVICE_ID)) {
      Serial.println("ok");
      mqtt.subscribe(topicCmd.c_str());
      Serial.print("[pulso] suscrito a "); Serial.println(topicCmd);
    } else {
      Serial.printf("falló rc=%d, reintento en 5s\n", mqtt.state());
      delay(5000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT); pinMode(LED_PIN, OUTPUT);
  setRelay(false);
  topicCmd = String("pulso/") + DEVICE_ID + "/cmd";
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("[pulso] conectando WiFi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println("\n[pulso] WiFi ok, IP: " + WiFi.localIP().toString());
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(onMessage);
}

void loop() {
  if (!mqtt.connected()) reconnect();
  mqtt.loop();
  if (timerActive && (long)(millis() - timerOffAt) >= 0) {
    timerActive = false; setRelay(false);
    Serial.println("[pulso] TIMER cumplido -> OFF");
  }
}
