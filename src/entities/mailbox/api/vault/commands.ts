// Upstash bills EVAL plus every executed redis.call. The final key lives in
// the same hash slot and holds only a per-origin UTC month total. Include the
// INCRBY itself, plus two commands to attach and account for the initial TTL.
// The meter is informational, never a substitute for an authorization check.
const meter = `
local function account(cost)
  local key=KEYS[#KEYS]
  local total=redis.call('INCRBY',key,cost)
  if total==cost then
    redis.call('EXPIRE',key,3974400)
    total=redis.call('INCRBY',key,2)
  end
  return total
end`;

// MGET returns false for both absent keys and keys of a different type. A
// corrupt primary must not look like an unclaimed installation. Empty strings
// are also invalid because every stored payload includes an AEAD tag.
const readRows = `${meter}
local function rows(first)
  local last=#KEYS-1
  local count=last-first+1
  if count~=2 and count~=11 then return nil,0 end
  local data=redis.call('MGET',unpack(KEYS,first,last))
  if #data~=count then return nil,0 end
  local extra=0
  if not data[1] then
    extra=1
    if redis.call('EXISTS',KEYS[first])~=0 then return nil,extra end
  end
  for i=1,count do
    if data[i]=='' then return nil,extra end
    data[i]=data[i] or ''
  end
  return data,extra
end`;

// The 60-second quota is shared by all instances, independent of month changes.
// The write also makes every read hit the primary. Count rejected requests too.
export const snapshot = `${readRows}
local n=redis.call('INCR',KEYS[1])
local cost=3
if n==1 then redis.call('EXPIRE',KEYS[1],60) cost=cost+1 end
if n>tonumber(ARGV[1]) then account(cost) return 0 end
local data,extra=rows(2)
account(cost+1+extra)
if not data then return -1 end
return data`;
export const swap = `${readRows}
local last=#KEYS-1
local data,extra=rows(1)
local cost=3+extra
if not data then account(cost) return -1 end
for j=1,last do
  if data[j]~=ARGV[j] then account(cost) return 0 end
end
local i=tonumber(ARGV[last+1])
local value=ARGV[last+2]
local expiry=ARGV[last+3]
local pending=ARGV[last+4]
if i==1 and (pending~='' or ARGV[2]~='') then cost=cost+1 end
account(cost+1)
if i==1 then
  redis.call('SET',KEYS[1],value)
  if pending~='' then redis.call('SET',KEYS[2],pending,'PXAT',expiry)
  elseif ARGV[2]~='' then redis.call('DEL',KEYS[2]) end
elseif value=='' then redis.call('DEL',KEYS[i])
else redis.call('SET',KEYS[i],value,'PXAT',expiry) end
return 1`;
export const report = `${meter}
return account(2)`;
