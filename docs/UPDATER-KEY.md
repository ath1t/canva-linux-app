# Updater key

Private key lives outside repo (~/.config/canva-linux-app/updater.key, mode 600). Back it up in a password manager and add as GitHub secret TAURI_SIGNING_PRIVATE_KEY. Losing it breaks auto-update for installed users; rotation requires manual reinstall.
