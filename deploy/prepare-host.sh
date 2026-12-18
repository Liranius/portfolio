#!/usr/bin/env bash
# One-time operator action, outside Actions. Never loads Nginx or changes sshd.
set -euo pipefail
umask 022
account=portfolio-deploy
home=/var/lib/portfolio-deploy
store=/srv/portfolio
lib=/usr/local/lib/portfolio
src=$(cd -- "$(dirname -- "$0")" && pwd)

fail() { printf '%s\n' "$*" >&2; exit 1; }

if [[ ${1:-} != --initialize ]]; then
    exec /usr/bin/python3 -I -B "$src/ssh_policy.py" "$@"
fi

[[ $# == 3 ]] || fail 'usage: --initialize CURRENT_PUBLIC_INDEX CONNECTIONS'
[[ $EUID == 0 && -s $2 && -f $2 ]] || fail 'requires root and a reviewed public welcome page'
for path in "$store" "$lib" "$home"; do
    [[ ! -e $path && ! -L $path ]] || fail 'existing install or partial initialization, inspect before continuing'
done
if getent passwd "$account" >/dev/null || getent group "$account" >/dev/null; then
    fail 'identity already exists, inspect before continuing'
fi
/usr/bin/python3 -I -B -c 'import sys; sys.exit(sys.version_info < (3, 10))'
# Reject obvious policy mistakes before creating anything. Group rules need a second pass.
/usr/bin/python3 -I -B "$src/ssh_policy.py" --check-candidate "$3" /etc/ssh/sshd_config
useradd --system --user-group --home-dir "$home" --no-create-home --shell /bin/sh "$account"
install -d -o root -g root -m 0755 "$lib" "$home" "$home/.ssh"
install -o root -g root -m 0644 "$src/controller.py" "$lib/controller.py"
install -d -o "$account" -g "$account" -m 0755 "$store"
runuser -u "$account" -- /usr/bin/python3 -I -B "$lib/controller.py" init < "$2"
install -o root -g root -m 0600 /dev/null "$lib/.initialized"
printf '%s\n' 'Initialized without an SSH key. Check the account policy before enabling access.'
