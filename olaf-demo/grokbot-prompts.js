/* The website demo of the Grok Bot prompt pack: the texts themselves come with the paid download. */
// i18n: skip (each language has its own texts here)
(function () {
  'use strict';
  const IDS = ['onboarding', 'skill', 'x', 'inbox', 'platforms', 'research', 'account', 'learnings', 'pause'];
  const SAY = {
    en: ['The full prompt comes with Olaf, filled in with your own details.', 'These lines come with Olaf too.'],
    nl: ['De volledige prompt krijg je bij Olaf, ingevuld met je eigen gegevens.', 'Ook deze regels krijg je bij Olaf.'],
    de: ['Den vollständigen Prompt bekommst du mit Olaf, mit deinen eigenen Angaben ausgefüllt.', 'Auch diese Zeilen bekommst du mit Olaf.'],
    es: ['El prompt completo viene con Olaf, con tus propios datos ya puestos.', 'Estas líneas también vienen con Olaf.'],
    it: ['Il prompt completo arriva con Olaf, già compilato con i tuoi dati.', 'Anche queste righe arrivano con Olaf.'],
    'pt-br': ['O prompt completo vem com o Olaf, já preenchido com os seus dados.', 'Estas linhas também vêm com o Olaf.'],
    ja: ['プロンプトの全文は、あなたの情報が入った状態で Olaf に付いてきます。', 'この部分の文章も Olaf に付いてきます。'],
    ko: ['전체 프롬프트는 내 정보가 채워진 상태로 Olaf에 포함되어 있습니다.', '이 문구도 Olaf에 포함되어 있습니다.'],
  };
  window.BW.grokPrompts = Object.fromEntries(Object.entries(SAY).map(([lang, [text, closing]]) => [lang, Object.assign(Object.fromEntries(IDS.map((id) => [id, text])), { closing })]));
})();
// i18n: end
