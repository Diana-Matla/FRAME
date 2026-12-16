
$ErrorActionPreference = "Stop"

$env:FLASK_SECRET_KEY = "frame-local-secret-key-2026"
$env:DB_USER = "student"
$env:DB_PASSWORD = "student"
$env:DB_HOST = "localhost"
$env:DB_PORT = "5432"
$env:DB_NAME = "coursedb"

$tests = @(
    "backend/tests/test_api.py",
    "backend/tests/test_db_constraints.py",
    "backend/tests/test_response_time.py"
)

$failedTests = @()

foreach ($test in $tests) {

    Write-Host "Running $test" -ForegroundColor Cyan

    python $test

    if ($LASTEXITCODE -ne 0) {
        $failedTests += $test
        Write-Host "FAILED: $test" -ForegroundColor Red
    }
    else {
        Write-Host "PASSED: $test" -ForegroundColor Green
    }
}

Write-Host "TEST SUMMARY" -ForegroundColor Cyan

if ($failedTests.Count -gt 0) {
    Write-Host "Failed tests:" -ForegroundColor Red

    foreach ($test in $failedTests) {
        Write-Host " - $test" -ForegroundColor Red
    }

    exit 1
}

Write-Host "All tests passed!" -ForegroundColor Green
exit 0
