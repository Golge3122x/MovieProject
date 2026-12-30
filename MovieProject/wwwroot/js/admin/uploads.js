export const maxImageBytes = 5 * 1024 ** 2;
const maxVideoBytes = 20 * 1024 ** 3;
const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const videoExtension = /\.(mp4|m4v|mov|mkv|webm)$/i;

export function validImage(file) {
    return file.size > 0 && file.size <= maxImageBytes && imageTypes.includes(file.type);
}

export function validVideo(file) {
    return file.size > 0 && file.size <= maxVideoBytes && videoExtension.test(file.name);
}
