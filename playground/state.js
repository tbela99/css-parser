

export async function encode(data) {

    const stream = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('deflate-raw'));

    // 
    return toBase64(new Uint8Array(await new Response(stream).arrayBuffer())).replace(/((\+)|(\/)|(=+$))/g, (all, one, two, three) => {

        if (two) {

            return '-'
        }

        if (three) {

            return '_'
        }

        return ''
    });
}

export async function decode(encoded) {

    const buffer = fromBase64(encoded.replace(/((-)|(_))/g, (all, one, two, tree) => {

        if (two) {

            return '+'
        }

        return '/';
    }));

    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));

    return new Response(stream).text().then(result => JSON.parse(result));
}

function toBase64(arraybuffer) {
    // @ts-ignore
    if (typeof Uint8Array.prototype.toBase64 === "function") {
        // @ts-ignore
        return arraybuffer.toBase64();
    }

    let binary = "";
    for (const byte of arraybuffer) {
        binary += String.fromCharCode(byte);
    }

    return btoa(binary);
}

function fromBase64(encoded) {
    
    // @ts-ignore
    if (typeof Uint8Array.fromBase64 === "function") {

        // @ts-ignore
        return Uint8Array.fromBase64(encoded);
    }

    return new TextEncoder.encode(atob(e));
}