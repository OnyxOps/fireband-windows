# Fireband landing page

Deploy index.html to the document root for fireband.app and keep its existing brand images and fonts in place. The Windows buttons download Fireband-Manager-x64.exe directly. GitHub serves the executable as an attachment and selects the latest stable Fireband Windows release.

The Windows release workflow adds this stable-name copy to each release. Its bytes match the versioned Manager asset. The signed versioned asset names and update manifests remain in place for desktop and Manager updates.

After deploying, check both Windows buttons on fireband.app. They should start an executable download without opening a release page.
