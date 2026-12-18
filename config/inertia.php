<?php

// Only the page paths differ from the package defaults: pages live in resources/js/pages (lower case),
// and the default 'js/Pages' only resolves on case-insensitive file systems (Windows), not on CI (Linux).
return [
    'page_paths' => [resource_path('js/pages')],

    'testing' => [
        'ensure_pages_exist' => true,
        'page_paths' => [resource_path('js/pages')],
        'page_extensions' => ['js', 'jsx', 'svelte', 'ts', 'tsx', 'vue'],
    ],
];
