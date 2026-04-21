# MiniAnalytics Integration Manual
**Target Audience:** Software Engineers / App Developers
**System URL:** `https://analytics.setactive.de`

## 1. Overview
MiniAnalytics is a lightweight, self-hosted event tracking system. It allows multiple applications to send telemetry data to a central dashboard using a simple REST API.

## 2. API Specification
All events are sent via a `POST` request to the tracking endpoint.

*   **Endpoint:** `https://analytics.setactive.de/api/events`
*   **Method:** `POST`
*   **Content-Type:** `application/json`

### Request Body (JSON)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `app` | String | Yes | Unique ID for your app (e.g., `touring-app-v1`). Used for filtering in the dashboard. |
| `type` | String | Yes | The category of the event (e.g., `level_finished`, `error`, `app_start`). |
| `argument` | String | No | Additional context or data (e.g., `level_5`, `user_clicked_help`). |

---

## 3. Integration Examples

### JavaScript (Web / React Native)
```javascript
async function logEvent(type, argument = "") {
  try {
    await fetch("https://analytics.setactive.de/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app: "my-touring-app", // Replace with your app ID
        type: type,
        argument: argument
      })
    });
  } catch (error) {
    console.error("Analytics Error:", error);
  }
}
```

### C# (Unity / .NET)
```csharp
using UnityEngine;
using UnityEngine.Networking;
using System.Collections;

public class AnalyticsManager : MonoBehaviour {
    [System.Serializable]
    public class AnalyticsData {
        public string app;
        public string type;
        public string argument;
    }

    public void SendEvent(string type, string argument = "") {
        StartCoroutine(PostEvent(type, argument));
    }

    IEnumerator PostEvent(string type, string argument) {
        AnalyticsData data = new AnalyticsData {
            app = "my-unity-app",
            type = type,
            argument = argument
        };

        string json = JsonUtility.ToJson(data);
        var request = new UnityWebRequest("https://analytics.setactive.de/api/events", "POST");
        byte[] bodyRaw = System.Text.Encoding.UTF8.GetBytes(json);
        request.uploadHandler = new UploadHandlerRaw(bodyRaw);
        request.downloadHandler = new DownloadHandlerBuffer();
        request.SetRequestHeader("Content-Type", "application/json");

        yield return request.SendWebRequest();
    }
}
```

## 4. Troubleshooting
*   **Data not appearing:** Check the "Apps Overview" in the dashboard. New apps appear automatically as soon as the first event is received.
