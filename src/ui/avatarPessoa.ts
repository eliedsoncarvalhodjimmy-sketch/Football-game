// Retrato de uma pessoa do staff: a foto, o rosto gerado ou as iniciais.
export const iniciais = (n: string) => n.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();

export const avatarPessoa = (n: string, t = 28, foto?: string | null, rosto?: string) => foto ? `<img class="avatar" src="${foto}" alt="" style="width:${t}px;height:${t}px;object-fit:cover">` : rosto ? `<span class="rosto rosto-staff" style="width:${t}px;height:${Math.round(t * 1.2)}px">${rosto}</span>` : `<span class="avatar avatar-ini" style="width:${t}px;height:${t}px;font-size:${Math.round(t * 0.4)}px">${iniciais(n)}</span>`;
