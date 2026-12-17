"""Settings for tools/art/cutout-poses.py, per picture (coordinates in the 512 px picture).
piece: polygons around what moves (weapon, with fists where they move along); keep: drawn unchanged on top (hands
that hold the weapon); fill: where the body continues behind the piece and gets filled in; pivot: what the piece
turns around. Poses: 1 second idle stance, 2 wind-up, 3 strike. ang in degrees, + = counter-clockwise on screen.
behind: the piece is drawn behind the body in that pose. trails: swing trail (a0 -> a1 in screen degrees)."""

CONFIGS = {
    # Ronin of a Thousand Swords: the Sun Sword turns in his raised hands, back over his head, then slashes down
    'keeper_lb': {
        'foot': (330, 352), 'tip': (357, 56), 'flash_col': (255, 205, 120),
        'pivot': (212, 140),
        'piece': [[(168, 134), (186, 128), (222, 108), (226, 90), (240, 80), (300, 52), (345, 42), (364, 46), (362, 64),
                   (345, 92), (320, 104), (296, 121), (276, 126), (262, 126), (252, 126), (244, 130), (238, 137),
                   (228, 140), (200, 152), (186, 162), (168, 162)]],
        'keep': [[(199, 124), (205, 114), (218, 109), (226, 112), (227, 128), (236, 136), (238, 172), (185, 172),
                  (200, 152)]],
        'fill': [[(226, 115), (275, 115), (275, 145), (226, 145)]],
        'fill_mode': 'outline',
        # ground swords and crystals around him: a still layer, he moves over it
        'props': [[(60, 118), (92, 116), (112, 150), (158, 225), (172, 262), (166, 300), (160, 318), (178, 335), (172, 345), (200, 370),
                   (196, 394), (150, 394), (95, 332), (62, 200)],
                  [(352, 168), (414, 168), (450, 208), (447, 332), (402, 362), (350, 398), (322, 398), (330, 376),
                   (352, 350), (356, 320), (352, 300), (349, 270), (353, 240)],
                  [(185, 366), (348, 366), (348, 428), (185, 428)]],
        'poses': [
            # second idle stance: breathes in, chest and arms rise
            {'body': [(270, 180, 2, -10), (270, 240, 1, -7), (212, 140, 2, -12), (265, 285, 0, -3),
                      (220, 320, 0, -1), (300, 320, 0, -1), (190, 345, 0, 0), (325, 345, 0, 0)],
             'ang': 6},
            # wind-up: crouches, leans back, back foot steps back, the sword tilts back over his shoulder, behind his head
            {'body': [(270, 180, -30, 28), (270, 240, -24, 22), (212, 140, -40, -6), (265, 285, -14, 18),
                      (220, 320, -18, 12), (300, 320, -6, 12), (190, 345, -26, 0), (325, 345, -2, 0)],
             'ang': 122, 'behind': True},
            # strike: lunges forward and down, front foot steps forward, the sword slashes down with a fire trail
            {'body': [(270, 180, 44, 26), (270, 240, 36, 20), (212, 140, 80, 46), (265, 285, 24, 12),
                      (220, 320, 8, 6), (300, 320, 40, 6), (190, 345, -3, 0), (325, 345, 48, 0)],
             'ang': -42, 'trails': [{'r0': 120, 'r1': 182, 'a0': 80, 'a1': -14, 'col': (255, 168, 58), 'alpha': 0.5}]},
        ],
    },
    # Blue Flame Sword Master: draws the greatsword up to shoulder height, then lunges and cuts down with a blue trail
    'blaze_lb': {
        'foot': (332, 404), 'tip': (417, 367), 'flash_col': (175, 225, 255),
        'pivot': (165, 200),
        # a wide band along the blade; inside it only the blade's own blues and its navy outline are taken
        'piece': [[(140, 178), (168, 168), (232, 200), (300, 238), (370, 268), (392, 270), (430, 372), (396, 380),
                   (340, 352), (280, 316), (220, 280), (170, 240), (142, 222)]],
        'piece_rule': lambda r, g, b: (b > r + 25) & (b > g - 12),
        'keep': [[(93, 144), (150, 139), (172, 149), (176, 175), (160, 190), (166, 223), (134, 226), (117, 206),
                  (110, 172), (92, 161)]],
        'fill': [[(170, 170), (345, 255), (345, 350), (170, 245)]],
        'fill_mode': 'nearest', 'fill_grow': 2, 'close': 71,
        'poses': [
            {'body': [(250, 140, 0, -8), (250, 230, 0, -6), (140, 185, 2, -9), (250, 300, 0, -2),
                      (180, 350, 0, -1), (320, 350, 0, -1), (150, 400, 0, 0), (330, 400, 0, 0)],
             'ang': 4},
            {'body': [(250, 140, -26, 20), (250, 230, -22, 18), (140, 185, -16, -16), (250, 300, -12, 16),
                      (180, 350, -12, 10), (320, 350, -4, 10), (150, 400, -20, 0), (330, 400, 0, 0)],
             'ang': 54, 'behind': True},
            {'body': [(250, 140, 40, 26), (250, 230, 34, 20), (140, 185, 70, 30), (250, 300, 22, 12),
                      (180, 350, 6, 6), (320, 350, 36, 6), (150, 400, -4, 0), (330, 400, 44, 0)],
             'ang': -12, 'trails': [{'r0': 215, 'r1': 292, 'a0': 92, 'a1': -46, 'col': (90, 180, 255), 'alpha': 0.32}]},
        ],
    },

    # Worldbreaker: hammer, stone fists and gauntlets swing as one piece around his chest; elbows follow, so his
    # upper arms stretch with it. Lifts it high and back, then slams it down in front with a green shock
    'breaker_lb': {
        'foot': (275, 410), 'tip': (410, 175), 'flash_col': (175, 255, 195), 'overshoot': -9,
        'pivot': (232, 232),
        'piece': [[(80, 66), (472, 76), (472, 252), (350, 252), (347, 160), (286, 152), (270, 143), (240, 133),
                   (200, 124), (184, 126), (166, 124), (80, 118)],
                  [(66, 108), (172, 108), (164, 128), (160, 150), (164, 168), (160, 178), (120, 190), (85, 184),
                   (66, 176)],
                  [(276, 148), (352, 148), (352, 248), (276, 248)]],
        'follow': [(118, 188), (302, 244)],
        'fill': [[(160, 110), (300, 110), (300, 180), (160, 180)]],
        'fill_mode': 'outline',
        'poses': [
            {'dy': -9, 'body': [(220, 190, 0, -5), (232, 270, 0, -4), (230, 330, 0, -1), (150, 405, 0, 0), (270, 405, 0, 0)]},
            {'ang': 12, 'dy': -22,
             'body': [(220, 190, -10, 12), (232, 270, -8, 12), (230, 330, -4, 10), (160, 370, -8, 6), (270, 370, -2, 6),
                      (150, 405, -14, 0), (270, 405, 0, 0)]},
            {'ang': -34, 'dy': 36,
             'body': [(220, 190, 18, 22), (232, 270, 14, 18), (230, 330, 8, 10), (160, 370, 2, 5), (270, 370, 18, 5),
                      (150, 405, -4, 0), (270, 405, 22, 0)],
             'trails': [{'r0': 170, 'r1': 250, 'a0': 50, 'a1': -40, 'col': (120, 240, 150), 'alpha': 0.45}]},
        ],
    },

    # Dawn Sovereign: the tripod shifts its weight, the body leans back to draw and forward on the release; the bow
    # with its arrows pulls back, then jolts forward with a streak of light
    'sunarch_lb': {
        'foot': (338, 396), 'tip': (388, 118), 'flash_col': (205, 222, 255), 'overshoot': -3, 'amp': 1.9,
        'pivot': (262, 170),
        'piece': [[(256, 86), (402, 80), (402, 248), (266, 244), (262, 200), (264, 150), (246, 152), (234, 158),
                   (250, 120)]],
        'poses': [
            {'dy': -7, 'body': [(225, 110, 0, -8), (225, 220, 0, -6), (225, 290, 0, -3), (165, 330, -2, -1),
                                (300, 330, 2, -1), (128, 386, 0, 0), (192, 410, 0, 0), (338, 396, 0, 0)]},
            {'dx': -14, 'dy': 5, 'ang': 9,
             'body': [(225, 110, -16, 8), (225, 220, -12, 7), (225, 290, -6, 6), (165, 330, -8, 3),
                      (300, 330, -2, 3), (128, 386, -6, 0), (192, 410, -2, 0), (338, 396, 0, 0)]},
            {'dx': 5, 'dy': -2, 'ang': -5,
             'body': [(225, 110, 16, 4), (225, 220, 12, 3), (225, 290, 6, 2), (165, 330, 2, 1),
                      (300, 330, 10, 1), (128, 386, 0, 0), (192, 410, 2, 0), (338, 396, 8, 0)],
             'trails': [{'pivot': (262, 900), 'r0': 768, 'r1': 792, 'a0': 100, 'a1': 76, 'col': (170, 205, 255), 'alpha': 0.4}]},
        ],
    },

}
