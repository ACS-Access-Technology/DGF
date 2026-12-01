<?php

namespace Tests;

use App\Services\Alerts;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Cache;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // The alert freshness marker lives in the cache, not in the test database: every test starts from a stale
        // engine, as a fresh deployment does, so the first page read computes the alerts of its own fixtures.
        Cache::forget(Alerts::STALE_KEY);
    }
}
