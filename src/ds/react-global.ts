// Le bundle MBDS est un script classique qui lit window.React au chargement.
import React from 'react';
(window as unknown as { React: typeof React }).React = React;
