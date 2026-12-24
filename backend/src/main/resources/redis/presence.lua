redis.replicate_commands()

local index = KEYS[1]
local sessions = KEYS[2]
local start = KEYS[3]

local action = ARGV[1]
local uid = ARGV[2]
local sid = ARGV[3]
local ttl = tonumber(ARGV[4])
local channel = ARGV[5]

local clock = redis.call('TIME')

local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)

local indexed = redis.call('ZSCORE', index, uid)
local started = redis.call('GET', start)

local duration = -1
local fresh = 0

redis.call('ZREMRANGEBYSCORE', sessions, '-inf', now)

if action == 'disconnect' then

    if redis.call('ZREM', sessions, sid) == 1
            and tonumber(started) then

        duration = math.max(0,now - tonumber(started))
    end

    redis.call('SET', start, 'closed', 'PX', ttl)

elseif action == 'connect' or action == 'renew' then

    if started ~= 'closed' then

        if not started then
            fresh = 1
        end

        redis.call('SET', start, started or tostring(now), 'PX', ttl)

        redis.call('ZADD', sessions, now + ttl, sid)

        redis.call('PEXPIRE', sessions, ttl * 2)
    end
end

local latest = redis.call('ZREVRANGE', sessions, 0, 0, 'WITHSCORES')

local change = '-'

if #latest > 0 then

    redis.call('ZADD', index, latest[2], uid)

    if not indexed or tonumber(indexed) <= now then
        change = '1'
    end

elseif redis.call('ZREM', index, uid) == 1 then
    change = '0'
end

if change ~= '-' then

    redis.call('PUBLISH', channel, uid .. ':' .. change .. ':' .. now)
end

return change .. ':' .. now .. ':' .. duration .. ':' .. fresh