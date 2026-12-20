<?php

use App\Http\Controllers\SiteController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', config('backpack.base.route_prefix', 'admin'));

// Адреса для домена сайта: nginx сайта проксирует сюда превью ссылок для ботов, /sitemap.xml и /robots.txt
// (deploy/nginx-site.conf). Без группы web: сессии и cookies ботам и поисковикам не нужны.
Route::withoutMiddleware('web')->prefix('site')->group(function () {
    Route::get('preview/{path?}', [SiteController::class, 'preview'])->where('path', '.*');
    Route::get('sitemap.xml', [SiteController::class, 'sitemap']);
    Route::get('robots.txt', [SiteController::class, 'robots']);
});
