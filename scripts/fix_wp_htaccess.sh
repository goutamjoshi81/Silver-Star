#!/bin/bash
cat << 'EOF' > /home/silverstarindia.net/public_html/.htaccess
# BEGIN WordPress
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
RewriteBase /
RewriteRule ^index\.php$ - [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.php [L]
</IfModule>
# END WordPress

# BEGIN NFD EPC
<IfModule mod_expires.c>
	ExpiresActive On
	ExpiresByType image/jpg "access plus 1 year"
	ExpiresByType image/jpeg "access plus 1 year"
	ExpiresByType image/gif "access plus 1 year"
	ExpiresByType image/png "access plus 1 year"
	ExpiresByType text/css "access plus 1 month"
	ExpiresByType application/pdf "access plus 1 month"
	ExpiresByType text/javascript "access plus 1 month"
	ExpiresByType text/html "access plus 2 hours"
	ExpiresByType image/x-icon "access plus 1 year"
	ExpiresDefault "access plus 6 hours"
</IfModule>
# END NFD EPC
EOF

chown silve3821:silve3821 /home/silverstarindia.net/public_html/.htaccess
chmod 644 /home/silverstarindia.net/public_html/.htaccess

# Ensure uploads directory and wp-content permissions are writable by WordPress user
chown -R silve3821:silve3821 /home/silverstarindia.net/public_html/wp-content
chown silve3821:silve3821 /home/silverstarindia.net/public_html/wp-config.php

echo "HTACCESS_FIX_DONE"
