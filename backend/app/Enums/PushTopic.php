<?php

namespace App\Enums;

/**
 * О чём посетитель согласился получать push-уведомления.
 */
enum PushTopic: string
{
    case Live = 'live';
    case Announcements = 'announcements';
    case Events = 'events';
}
