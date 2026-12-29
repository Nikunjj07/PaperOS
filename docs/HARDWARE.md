# Lowercase SC03h
Inspected GitHub wapenshaw/nuprint 57d359d (MIT, docs/protocol.md and iprint.rs, physical SC03h-3DE8), loky98/printer-cat bde18ad (browser profile, no license file found; warns against A6), NaitLee/Cat-Printer dc04283 (GPL, generic commander uses A6), zmras/cat-printer-web c426f78 (generic commands, no license file found). Independent implementation; no imported driver code. [Chrome guidance](https://developer.chrome.com/docs/capabilities/bluetooth/) requires a secure context and user gesture.

## Interoperability notes

* Discover `SC03h-` by name (the tested unit advertised AF30). Check lowercase prefix plus four hexadecimal characters even in the unfiltered picker. Require GATT AE30, AE01 write without response and AE02 notify; subscribe to AE04 notify if present. All UUIDs use the Bluetooth base. Ignore AE3A. Reject SC03H.
* Frame hex: `51 78 opcode 00 lengthLE16 payload crc FF`. Replies use `01` direction. CRC-8 polynomial 07, initial 0, payload only. A3 00 preflight requires fresh status. First status byte bits 01/02/04/08 stop on paper/lid/heat/power, 80 busy. AE 10 pauses; AE 00 resumes. No assumed battery percentage.
* A4 33 quality, AF energy 5000 little endian (4250 light, 5750 dark per NuPrint), BE 00 image, BD 0A speed. A2 for each 48-byte row, left pixel in low bit, black=1. BD 19 then twice A1 30 00 for about 12 mm feed. After settling, query A3 again. No A6, firmware, reverse feed or persistent writes. Final status cannot prove physical printing.
* Writes ≤180 bytes serialized with 30 ms spacing and 300 ms after each 22 chunks. Browser doesn't expose negotiated MTU. An incompatible limit, stalled buffer, expired transfer or missing status stops the job. Check paper before reconnecting. No blind replay.
* References report ~200 dpi; 8 dots/mm ≈ 203 dpi. 384 dots ≈ 48 mm on 56 mm paper. Actual speed, alert flags, density, BLE write size, QR readability and feed on this Spenco are pending.

## Owner checklist — use disposable test letters

1. In Windows Chrome on HTTPS or localhost, sign in, close competing printer apps, load thermal side correctly, power on, open Printer → Connect printer. Choose `SC03h-F43F` or `SC03h-0000`. If missing, use Show all Bluetooth devices. Check OS Bluetooth and browser site permissions. No printer service: restart device and browser and retry.
2. At normal density run Test text. Confirm legible upright text. Run Test image. Check black mountains, tonal gradient, white background and left/right polarity.
3. Run Calibration strip once. Measure width (~48 mm), central bar (20 mm), extra feed (~12 mm); verify both edges, text sizes, scan QR (`https://example.org/`). Stop if heat, clipping, excessive feed or corruption occurs.
4. Disconnect, reconnect. Submit a small drawing, then a photo and a song link. Print Next Letter by hand. Verify no onscreen preview, paper order, detail and QR. Confirm only physically successful jobs; inspect archive and reprint.
5. Interrupt a disposable job by disconnecting. Reload. Resolve the prior attempt, retry only if missing. Check no automatic duplicate. Allow two minutes for abandoned preparation, five for lost transmissions.
6. Repeat on Windows Edge and Android Chrome over HTTPS. Record browser/OS, advertised name, exact error or status, measurements and scan result. Share no private content. No physical results recorded yet.
