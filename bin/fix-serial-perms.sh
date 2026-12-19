#!/bin/bash
# Grant the login user access to USB serial (CH340/CP210x/FTDI) for ESP flashing.
set -e
U="${SUDO_USER:-$USER}"
usermod -aG dialout "$U"
echo "Added $U to dialout."
echo "NOTE: group changes need a fresh login (or run: newgrp dialout) to take effect."
echo "Quick test after re-login:  ls -l /dev/ttyUSB0"
