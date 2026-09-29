# Latch v1 — live proof — 2026-09-29

## login (readable words, no tokens typed)
login: OK session issued 2026-10-29T03:29:02.492Z

## wrong password x3 -> lock
401 401 423 
## website = the app
<title>Latch Orchestrator
## admin gone:
401

## full task run under the password session
task: TSK-9406
poll 1: completed 100%

## audit chain
chainOk: true records: 12

## restore drill
RESTORE-DRILL: chainOk=true records=12 (backup tar extracted in a throwaway container; ledger verifies)

## APK
~/Desktop/Latch-1.0.0.apk — signed, zipaligned, cert CN=Latch O=Northlatch Labs LLC SHA-256 519e767a…b2a96f
