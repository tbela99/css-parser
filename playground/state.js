
export async function encode(data) {

    return encodeURI(JSON.stringify(data))
}

export async function decode(data) {

    return JSON.parse(decodeURIComponent(data))
}