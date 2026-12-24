local clock = redis.call('TIME')

local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)

if ARGV[1] == 'expired' then

    return redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', now, 'LIMIT', 0, 256)

elseif ARGV[1] == 'online' then

    return redis.call('ZRANGEBYSCORE', KEYS[1], '(' .. now, '+inf')

else

    local deadline = redis.call('ZSCORE', KEYS[1], ARGV[1])

    if deadline and tonumber(deadline) > now then
        return {ARGV[1]}
    end

    return {}
end