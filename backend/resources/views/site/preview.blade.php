{{-- Превью ссылки для ботов мессенджеров и соцсетей (SiteController::preview). Людям nginx отдаёт сам сайт. --}}
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>{{ $page['documentTitle'] }}</title>
    <meta name="description" content="{{ $page['description'] }}">
    <link rel="canonical" href="{{ $page['url'] }}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="{{ \App\Services\Site\LinkPreview::SITE_NAME }}">
    <meta property="og:locale" content="ru_RU">
    <meta property="og:url" content="{{ $page['url'] }}">
    <meta property="og:title" content="{{ $page['title'] }}">
    <meta property="og:description" content="{{ $page['description'] }}">
    <meta property="og:image" content="{{ $page['image'] }}">
    <meta property="og:image:width" content="{{ $page['imageWidth'] }}">
    <meta property="og:image:height" content="{{ $page['imageHeight'] }}">
    <meta name="twitter:card" content="summary_large_image">
</head>
<body>
    <h1>{{ $page['title'] }}</h1>
    <p>{{ $page['description'] }}</p>
    <p><a href="{{ $page['url'] }}">{{ $page['url'] }}</a></p>
</body>
</html>
