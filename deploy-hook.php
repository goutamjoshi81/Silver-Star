<?php
$token = $_GET['token'] ?? '';
if ($token !== 'silverstar2026') { http_response_code(403); die("Forbidden: Invalid token"); }

$targetDirs = [
    '/home/admin.silverstarindia.net/public_html',
    '/home/silverstarindia.admin/public_html'
];

echo "<pre>\n";
echo "=== Silver Star Platform Auto-Deploy ===\n";

foreach ($targetDirs as $dir) {
    if (!is_dir($dir)) continue;
    echo "\n[Updating {$dir}]...\n";
    chdir($dir);
    
    // 1. Git pull latest changes
    $gitOut = [];
    exec("git fetch origin main 2>&1", $gitOut);
    exec("git reset --hard origin/main 2>&1", $gitOut);
    exec("git log -n 1 --oneline 2>&1", $gitOut);
    echo implode("\n", $gitOut) . "\n";
    
    // 2. Set permissions for LiteSpeed web server
    if (strpos($dir, 'admin.silverstarindia.net') !== false) {
        @exec("chown -R admin3685:admin3685 " . escapeshellarg($dir));
        @exec("chmod -R 755 " . escapeshellarg($dir));
    }
}

// 3. Restart PM2 backend process
chdir('/home/admin.silverstarindia.net/public_html');
echo "\n[Reloading PM2 Backend Server]...\n";
$pm2Out = [];
exec("pm2 restart silverstar-backend --update-env 2>&1", $pm2Out);
echo implode("\n", $pm2Out) . "\n";

echo "\nDeployment to admin.silverstarindia.net Completed Successfully at " . date('Y-m-d H:i:s') . "\n";
echo "</pre>";
