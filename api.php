<?php
/**
 * api.php - Analytics Platform Backend for PHP/MySQL
 * 
 * Instructions:
 * 1. Create a MySQL database on your host.
 * 2. Run the SQL table creation script (see below).
 * 3. Update the configuration variables in this file.
 * 4. Upload this file to your web server.
 */

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit;
}

// --- CONFIGURATION ---
$db_host = 'localhost';
$db_name = 'your_database_name';
$db_user = 'your_username';
$db_pass = 'your_password';

// Secret for signing shared URLs (Must match the one in your React app if you use one there)
$shared_secret = 'analytics-platform-secret-key-123';
// ---------------------

/* 
SQL TABLE CREATION SCRIPT:

CREATE TABLE IF NOT EXISTS events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    app VARCHAR(255) NOT NULL DEFAULT 'default',
    type VARCHAR(255) NOT NULL,
    argument TEXT,
    date DATE NOT NULL
);
*/

try {
    $pdo = new PDO("mysql:host=$db_host;dbname=$db_name;charset=utf8mb4", $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// Better path detection for shared hosts
$request_uri = $_SERVER['REQUEST_URI'];
$script_name = $_SERVER['SCRIPT_NAME'];

// Get the path part before the '?'
$request_path = explode('?', $request_uri)[0];

$path_info = str_replace($script_name, '', $request_path);

// Fallback for .htaccess routing (if request is /api/...)
if (strpos($request_uri, '/api/') !== false) {
    $path_info = '/' . explode('/api/', $request_path)[1];
}

// --- ROUTING ---

// POST /events
if ($method === 'POST' && $path_info === '/events') {
    $data = json_decode(file_get_contents('php://input'), true);
    $app = $data['app'] ?? 'default';
    $type = $data['type'] ?? null;
    $arg = $data['argument'] ?? '';
    $date = date('Y-m-d');

    if (!$type) {
        http_response_code(400);
        echo json_encode(['error' => 'Type is required']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT INTO events (app, type, argument, date) VALUES (?, ?, ?, ?)");
    $stmt->execute([$app, $type, $arg, $date]);
    
    echo json_encode([
        'id' => $pdo->lastInsertId(),
        'app' => $app,
        'type' => $type,
        'argument' => $arg,
        'date' => $date
    ]);
}

// GET /apps
elseif ($method === 'GET' && $path_info === '/apps') {
    $stmt = $pdo->query("SELECT DISTINCT app FROM events ORDER BY app ASC");
    echo json_encode($stmt->fetchAll(PDO::FETCH_COLUMN));
}

// GET /events
elseif ($method === 'GET' && $path_info === '/events') {
    $app = $_GET['app'] ?? null;
    if ($app) {
        $stmt = $pdo->prepare("SELECT * FROM events WHERE app = ? ORDER BY id DESC");
        $stmt->execute([$app]);
    } else {
        $stmt = $pdo->query("SELECT * FROM events ORDER BY id DESC");
    }
    echo json_encode($stmt->fetchAll());
}

// DELETE /events/:id
elseif ($method === 'DELETE' && preg_match('#^/events/(\d+)$#', $path_info, $matches)) {
    $id = $matches[1];
    $stmt = $pdo->prepare("DELETE FROM events WHERE id = ?");
    $stmt->execute([$id]);
    echo json_encode(['success' => true]);
}

// GET /stats
elseif ($method === 'GET' && $path_info === '/stats') {
    $app = $_GET['app'] ?? null;
    if ($app) {
        $stmt = $pdo->prepare("SELECT date, app, type, argument, COUNT(*) as count FROM events WHERE app = ? GROUP BY date, type, argument ORDER BY date ASC");
        $stmt->execute([$app]);
    } else {
        $stmt = $pdo->query("SELECT date, app, type, argument, COUNT(*) as count FROM events GROUP BY date, app, type, argument ORDER BY date ASC");
    }
    echo json_encode($stmt->fetchAll());
}

// GET /share-token
elseif ($method === 'GET' && $path_info === '/share-token') {
    $app = $_GET['app'] ?? '';
    $range = $_GET['range'] ?? '30d';
    $types = $_GET['types'] ?? '';
    
    $data = "$app|$range|$types";
    $signature = hash_hmac("sha256", $data, $shared_secret);
    $token = base64_encode("$data:$signature");
    
    echo json_encode(['token' => $token]);
}

// GET /shared-stats
elseif ($method === 'GET' && $path_info === '/shared-stats') {
    $token = $_GET['token'] ?? '';
    if (!$token) {
        http_response_code(401);
        echo json_encode(['error' => 'Token required']);
        exit;
    }

    try {
        $decoded = base64_decode($token);
        if (strpos($decoded, ':') === false) throw new Exception("Invalid token format");
        
        list($data, $signature) = explode(':', $decoded);
        
        if (hash_hmac("sha256", $data, $shared_secret) !== $signature) {
            http_response_code(403);
            echo json_encode(['error' => 'Invalid signature']);
            exit;
        }

        list($appName, $range, $typesStr) = explode('|', $data);
        $selectedTypes = $typesStr ? explode(',', $typesStr) : [];

        $sql = "SELECT date, app, type, argument, COUNT(*) as count FROM events WHERE app = ?";
        $params = [$appName];
        
        if (!empty($selectedTypes)) {
            $placeholders = implode(',', array_fill(0, count($selectedTypes), '?'));
            $sql .= " AND type IN ($placeholders)";
            $params = array_merge($params, $selectedTypes);
        }
        
        $sql .= " GROUP BY date, type, argument ORDER BY date ASC";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $stats = $stmt->fetchAll();
        
        echo json_encode([
            'stats' => $stats,
            'appName' => $appName,
            'range' => $range,
            'selectedTypes' => $selectedTypes
        ]);
    } catch (Exception $e) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid token']);
    }
}

else {
    http_response_code(404);
    echo json_encode(['error' => 'Endpoint not found']);
}
