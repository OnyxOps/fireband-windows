# Fireband landing page

The VPS serves the landing page from /srv/fireband/public/index.html. Existing fonts and brand images live under the same document root. The nginx policy allows scripts served from the site's own origin.

Both buttons download /downloads/Fireband-Manager-x64.exe directly from fireband.app. The systemd timer mirrors the Manager from the latest stable Fireband Windows release hourly. The service checks the published size and SHA-256 before atomically replacing the file. Failed checks leave the last verified copy available. The release workflow includes the stable-name Manager asset alongside the signed, versioned update assets.

VPS configuration is in vps/. Install the mirror script at /usr/local/libexec/fireband-mirror-release.py, install the service and timer in /etc/systemd/system/, and run it under the unprivileged fireband-mirror system account. Add the download location to the Fireband nginx server block, run nginx -t and reload nginx before switching the links. Check the timer with systemctl list-timers fireband-release-mirror.timer and review sync results with journalctl -u fireband-release-mirror.service.
