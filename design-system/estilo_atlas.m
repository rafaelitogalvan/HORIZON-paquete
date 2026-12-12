function cfg = estilo_atlas()
% ESTILO_ATLAS Design System HORIZON para figuras MATLAB (300 dpi, colores oficiales PROTOPIA)
cfg.primario   = [13 43 69]/255;     % #0D2B45
cfg.secundario = [0 128 115]/255;    % #008073
cfg.acento     = [217 138 22]/255;   % #D98A16
cfg.c1s        = [42 125 184]/255;   % #2A7DB8 codim 1 suave
cfg.c1n        = [181 128 30]/255;   % #B5801E codim 1 no suave
cfg.c2s        = [124 107 176]/255;  % #7C6BB0 codim 2 suave
cfg.c2n        = [194 86 107]/255;   % #C2566B codim 2 no suave
cfg.lw         = 1.8;
cfg.dpi        = 300;
set(groot, 'defaultAxesFontName', 'Segoe UI', 'defaultAxesFontSize', 10, ...
    'defaultAxesGridAlpha', 0.22, 'defaultLineLineWidth', 1.8);
end
