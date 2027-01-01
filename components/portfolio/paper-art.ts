// Original ASCII print loop. Separate runs of paper carry the highlight around the machine.

export const computer = {
  row: 13,
  art: `                              &
                            &%X%&X
                          %&%%&&&X
                       ##%X%&%&&#
                     %&&&%###&%%
                   #&#M&##&MM%                                        ooooxoxoo
                M@%##M@@%MM%                                         o00o0oX00ooooxooo**o
              M@@#M@#@@M@@@@@@                                       0000oooo0oo0ooooooooxxxoxxooo
           @@@MM@@@MMM@M@@@%@M@#@@@@@@@                                     o00ooooo0000oXoxxooooo*oxxo&
         @@M@@@@@@@MM@M##@M@#@&##%%##@%%%&@@@@@@@                             X00oXo0Xoo00X0oo0oo*oooxoX
          @@@@@@@@@@MMMM@@@M&@@MM##M%#%&%%&#%%##&&&&@@@@@@@                 oX000XXX00oXo00oXo0oooX0xooo
         @@@@@@@@@@@@@@@@@@@MM@M@MM@%MM#&&&M%&X%%%&%&%&X%&&&X&@@@@@@     XX0XXX00XX0XoX0x0X00oXX0ooo+=+x
         @@@@@X&&&%%&&@@@@@@@@@@@@@@@@&%%#%###%%%#%&&%&&&&X&&&&X&X&&0XX@XXX00&XX0XXXX&0X0X&XX0o0o0+=-*-*
         @@@M&#&&&XXXX&X&&0&&XXMM@@M@@@@@@@@@@@@%#%#&%%%&%&&&&&X&X&&X0&&&&&X&XXX&&&XXXX&&XX&o0oo+*+* +=x
         @@@&%XX&&   X&X&XXXX&&&XX&&0X&00@#M##@@@@@@@@@@@&%&&X&%&&X&&X&&&&&X&XXX&XX&%&&XX0Xoo*o**x+  +-x
         @@M#XX& .,.,:.,       XX&&XXXX&X&&XX000ooX%%&X&@M@@@@@@@@MX&%X&&X&%X&XX&X&&&&&XX00xx=*x ++  --x
         @@M%X& .:,::,:.::,,::,,..       &X&XXX0&X&XXo0oo*0o%&&%&@@@@@@#@@MM@&&&&&&&XXX0X+=**x+  *=  +-o
         @@MXX& ,::&&&&&%:,:.::,.:::,::.::::      0XX&X&&XXX&X&*oxooox&&&&&@@@@@@&&0XX***o*  **  +-  =xo
         @@@&&& ::.&             &,:.::.;.,:::::,:,::       %&&XX&&&X&XXox*xooxx&XXXo*o*x*+  x*  **  +-x
         @@@%&& :::&                      &&,:,:,::,,:::::,::::       XX&X&&o0**ox+xo*o  **  *+  =+  =-*
         @@M%X& :,,                                 &X::::;,,-:;:::::;:::  X&xoxxx*oxx*  *+  +*  ++  --o
         @@@&XX :;:                                           &;:::-:::;;:, X&ox+ooxx+o  **  =*  -- -=-o
         @@@&XX ;::                                                  X&X&;:; X&ooooo*oo  +*  x+  -=-=+;o
         @@M&XX ::,                                                     X:,: X%*oxxo**x  +*  ++====-=--*
         @@@%&X :,:                                                     X;:; &Xx*x**o*+  =*  ==*+--+-.=+
         @@M&XX ::,                                                      :-: &X*xx**x+x  **+==-=-=-.=-;*
         @@M&XX ::.                                                      :;; X&xxxx*x+* =+*++*=++.--=-=x
         @@&&&X :;,                                                      ;:- XX*x**x=x==+=*=+=..*+-- --+
         @@##XX ;:-                                                      ;:; X&xxooox+++-+==.+*-=  *--++
         @@M&&X ,;;                                                      :;; XX+*o*x+x=x*=.=+-=  --- -x+
         @@#XXX ;;:                                                      -:: X&*xx*++*x..++-=  =+=   =-*
         @@#&&& ;:;                                                      ::; X&o*oo+=+x--*  ===-  -----*
         @@M&XX ;::                                                      -;- X&*+xxx*-**  +-+   --;  -=*
         @@%&X& ;::                                                      --- &X*oo++*+-=-=-  -=-    --;+
         @@M&XX :-:                                                      ;:; 0Xxx**=*+**   --=    --;--+
         @@@X&& ;;;                                                      ;:- XX**oo+*+-- ---    -------+
         @@M&XX ;:;                                                      :-; &Xx*ox=-=-++    ;--=--;;;-*
         @@M%&X ::=                                                      ;-- &&*+-==-=-+   -=;-------:-*
         @@#X&& ;;:                                                      ;-- &&xx*x==-+=-====-=----- ;-+
         @@#&&X -;-o                                                     ;;- &0+o++=-=-=+--==+---==  --*
         @@#%&& -;;o                                                     --- X&**+x+====---=---  =-  --x
         @@#&&X -;;0oo                                                   --+ X&*+*x-+-=+--*----  -;  --*
         @@M&0&& ;--:::--;ox                                             ;-- XX**o*--=--=--  =-  =-  ;--
         @@%X%&&&  -;--;---:-;---;-:o*                                   --: &X**+x=---= -+  ;-  ;-  --+
         @@%&&XXX&XX       --;;:-;----;;--;---x                          --- &&+*+x--;=  =-  --  --  -;*
         @@#&XXXXXXXX&&X&&&&&X       ---;-;;-----=--+--x+               *;-- &&*++x--==  -=  --  -=  -;
         @@#&X&&X&XXXXXXX00&X&&&X&&&X&XX      ;=-------=--;----;=*+  +++=;;- X&x=x*-=-=  =-  +;  :-  ;-+
         @@%XX&XX .:,X00XX0o0o0XoXoooX%X&&&%&&&&&       --===;---=--=--;-:;= XXxo**===-  =-  -    ;  : =
         @@#XX00& ::.:,:;:,,  X00XoXXoo0oooxoxo&X&XX&&X&&%X       ------=-+  &X****--=-   :   =
         @@M&X&&X ::      ,.  o0X000o0,xo0000ooooxxx+**xXXXX&XXXX&XX&      &X#++*+*- +    -  --  ;-  +-
         @@#XXX&X ,.      .,  00XoXoo0:   ,,.,,:.ox+x+*xx+x*+*ox*+0&XXX&X&&X&o++xxx=-=-  -   =-  -    -
         @@#XXX&X ,,:.:,: ..  Xo000Xoo,             ,:.,.,**xx=++*++x*=+*xx***=+x*---    =-   -  = - --*
         @@#X&X&XXXXXX0:,.:.  0oo0oooX,                       ,,,,:,++++*+-xo+*x===; =   -   -    =  ---
         =-;X&XX&XX0000XXX0X0000ooo0oo,,:,                             .,.,:,,-+*x+---=  ==  +---;+  ; X
         --+.;::,:,: :X  0ooXXo0X0xX00oooo                                     .+=+;  ;  -  -=-  =:::  0
          *+:;----:,:,:  :,  :  oo ox00xo0                                     .xx= ;--   ---=--; x ox
            &&&X&&&=;;-----;;:: :,  :::;.x                                     ,==+- -  --    :;o x x
                   X&&&&&%&&=;----:-:;:::::                                ::.:,+*x=----- -; : ***
                             %&&%%&&X&;;:;;                                ==-=x-xx-;--=- : ** x
                                       &%&%&                                ===+++*-;  : ox
                                                                            ::::-=x--:: *ox*
                                                                             ::,:::  o o*
                                                                              -=-=-*o o
                                                                               &&xxo
                                                                                **`,
};

export const shade = {
  row: 57,
  art: `                                                                                                           -  .-
                                                                                                       +
                                                                                                        .  : :  :  .-
                                                                                              -  ;    -  : : - :-   -
                                                                                         ;   -   --  -=*      .
                                                                                    ; -  =             * .-   :.: .
                                                                                          =       -  - *
                                                                                     --      +    = -    .  - .
                                                                                    = -   -   -  ; =-    .--
                                                                                                   -= ,    .
                                                                                    --    ;    --    oo
                                                                                   -     -       : x  *
         .                                                                          = -   -=--   * o :
    :      -. --                                                                         -  ; +   +
 :   -  ::               -                                                               ; *  o
-  :   .     -   -    .-    : -: -:                                                  -- :  *x+.
         -   . -  - - :   -         -   :.                                             *
  . .. ::     -   -    :       -    :  .   - .                                     :x x  -
   .  . -: -.     :  ::- -   -         .  :                                          o
        --- : : :    - :   . -        : .. . . .
            .         :    :.   .   :
                  :   :  :  .  -:   -    -     .    -
                             .         -        :    . -
                                             :  :         - .`,
};

export const lamp = {
  row: 62,
  art: `                    @@@@@@
                    @@@@@@
                         @`,
};

export const outfeed = {
  row: 65,
  art: `                                         o   *.---
                                             o.*ox*xoox----
                                          o000.*xox*xxox*x+*xxoo-----
                                          0XXX0oooxxxox*xox*oxooooooo.o   X
                                          X   X.oooXoxoxo0ooXo0oo0o*oo0   o
                                           XX &.xo ooooox0x  0oXooooXo0X0o0
                                           X&XXX.Xo  o0ooX    0      o.0XX0
                                            X   &0o    00     oX0X0ooX0X   X
                                             X   Xo00        XX00X0X0X0.XX X
                                              &&&&&o&XX0    oXXXX     XXX&&&X
                                               %%  %&XX00XXX0&&&XXXX XX&X&   X
                                                 M% &.XXXX&&&&XX&&&XXX&X&&&   %
                                                   @ @@.&--&&&XXXX&&&X&&X&&%&&&&
                                                     MM  .&&&%&&&&--#%&&&&#%.%  &
                                                        M@ @.&&%%M&&%%%#%&&--%#
                                                             @@@.% &#M%% #%&#&M&@%#%
                                                                   @@@@      #   #.#
                                                                             @.
                                                                                      @@@
                                                                                               @@@@`,
};

export const turn = {
  row: 47,
  art: `                                                                                                                         &X  X
                                                                                                                         &X&&&----X0Xo0X
                                                                                                                            &XXooo00XoXX----o00XX0
                                                                                                                        &   &X0XoXo0oXXoXoXoXXoXXX----.0&  &
                                                                                                                        X%X&&.0o&0XX00oXX0X0X00XXXXXX&.X&XX&
                                                                                                                        X&&&&.000oXXoo00X0XXXXXXXXX&X0.&  XX
                                                                                                                        %   %.oo0Xo   XX0XXXXXX00&XX&%.X   &
                                                                                                                       &    &00X        XXXXXXXXXXXXXX.&X&&&
                                                                                                                       &&&&&.X0          X&XXX   XX0XX%&X&&&
                                                                                                                       &&X&&.XX   XXX0    XXXX      &.&   &
                                                                                                                      &   &&00& oXXXXXX    XXXXXX&&XX.&   &
                                                                                                                      &   &.XX0XXX&XXXX0   &&&&&&&&&&.&&&X&
                                                                                                                     &%%%M%.XXXXX0&&&X&XX  XX      &X&%%&X&
                                                                                                                     %   #.XX0X&X&&&XX0&X& %&&X&#&&%.&   &
                                                                                                                    #    &.XX&X&0X&&&XX&X&&X&%&&X&0X%&   &
                                                                                                                    X##%%.X&XX&&X----&XXX&&&X&&XX&&.&#%%%
                                                                                                                   %%%&#%XX&X&X0%&XXX&&&XX&----&&#%#&   &
                                                                                                                  #    M.XX&%XXXXX&X&&&&&&&&X%&&&%.%   %
                                                                                                                  #   M.&&XXX&%X&XX&&&&X#&&&&%&%&&%#&%%%
                                                                                                                 ##%###X%&&&    X%&&X%&&&%&&&&#&%.#&&%M
                                                                                                                %   @&&X&        %&&&&&&%&&#&XX&.&   %#
                                                                                                               @    %.X&     &    &&&%&    &&#&.#M   &
                                                                                                              @##M##.%&  %&&&&     &&%%&&%   &#.#&%##
                                                                                                             M   @%.%&%&&%%%&&&     &&%%&%#%##.#   M
                                                                                                            @   @%.&#&&%&&&&#%%%   %%    &##&.M   M
                                                                                                           MM#MMM&&#%%&&&%%%%%#&# %%%%#%  #%.###M#
                                                                                                         @@   @.--%%#&%&#&&&#%&#M%###%&%#M%.#   #
                                                                                                        #    M.#%#%&%&&##---#%&MM###&%#M%%.M   M
                                                                                                      @M@%@@.&%%%%#%%%#%%%&#%@###@#---#M.@@MM@#
                                                                                                     @   M@.#&&&M#M %##%#M%M#%%&M##M##@.M   @@
                                                                                                   @@@@@@.%#M#&     &#&#MMM@&M@MMM@%MM@@   M
                                                                                                @@   @@.&%           %@@##@#MM##M@@M.M@@M@@
                                                                                             @@@@@@@.%%# ##MM@%#     M#M@      @##.@    M
                                                                                          @@    @.##MM#M#M##MM#M#    @MM##@#@#@#.@@@@@M
                                                                                    @@@    @@.##M--##M#@@#@@MMM@# @#@@     @M@.@    @
                                                                               @@@@@@..M@M@M@#@@@M@M@@@MM@@--@@M@@@@M@@@@@@.M@@@@@
                                                                                         @@@#    @@@@@@@@@@@@@@@M@@@@--.@@    @
                                                                                                     @@@@  @@@@@@.@@@    @@
                                                                                                              @@@`,
};

export const returnFeed = {
  row: 3,
  art: `                                                                     XXXX&&X
                                                                               &X& &00
                                                                                         -0XXX&0&
                                                                                                 oo-X0X&XX.&
                                                                                          o  X.ooxxooooo0000XX-.  &
                                                                                            X0000xo  xxoX0   o0oXXX.  X
                                                                                              00  o+**        o0oo0o o.X&o
                                                                                                ooo 0.***x   o+o*x*  o00oo  &
                                                                                                  ooo0ox+x+=*xoxoxxxo**oooo.0X0o
                                                                                                    o  0o**+xo*+**+o**ooxxoxx.o  X
                                                                                                     ooX0o.++xx+--xo+xxoxo*oxox.ooo0
                                                                                                       o  xo+++x**xxx*+oo+*---*o*X  ox
                                                                                                        o   0++*x+o*+**++xo*ooxxo*.o
                                                                                                         Xoxxo.-*+x*x**ox+  xxxxx*x*.xoxx
                                                                                                           o  o.+=  ***xx    **     o.o
                                                                                                            0  o.+*    *      *x*ooooxo0oo o
                                                                                                             o0oxo++*+       x*ooox*oxoxooo00
                                                                                                              o  oXxx*-+    +ox+xx     oo.o  o
                                                                                                               0  o.o+xoxx *xoxxx*x*ox*ooo.Xox
                                                                                                                00X0.xo**+*oo**xxxoxooxxx0x.0ooo
                                                                                                                Xo0XX.xxooxxxoxx0oooxxxoooxX.0  0
                                                                                                                 o   0.xo*oo-----xooxXooooo00.X  o
                                                                                                                  XX& o.xxo0ooooooooooooo----0ooXoX
                                                                                                                   X0&XXoooooo0oo0oooo00XXo0X000   0
                                                                                                                   X   X.oo*ooooxoXooo oo0oXX0X.X   0
                                                                                                                    X   oooo 0ooo0Xoo  oooX0oo0o.0X0XX
                                                                                                                    00X%X.oo   Xo0o0    oX     0oX XXX
                                                                                                                     0 X&&.00    0      0X00X0X0X.&   X
                                                                                                                      X  &.o00        00X000XXX&XX.XXX&
                                                                                                                      &X&%&.00oX     oX&0XX      XoX&X&&
                                                                                                                      &&#&X.o0XXXo o000XX0X&0XXXXXX.X   &
                                                                                                                       X   &X0oXXXXXXXX0XXX&XX0XX0X.&   &
                                                                                                                       &   &.XoX&Xo0XXX0XXXoX&XX&XX&.&X&&X
                                                                                                                       &%%X&.--XXX00X000X0XXX&0X%0&X.&&%&0
                                                                                                                        %&&&&X0X&0X0o&----X&X&&XXXXXX&%  &
                                                                                                                        &   %.X0oXXoX0X&XXXXXXX0X----.&   &
                                                                                                                        %   &.XXXXXX&XXXXXXX0&&XX0XX&.&&&%&
                                                                                                                        %&&#&.XX&&&XXXX0XXXX X&XX&0&&&&   %
                                                                                                                         &  %&0X XXXX&0&X0   XX0XXX&&&.X   &
                                                                                                                         &   &oXX  X0XX00    XX     XX.&&&&&
                                                                                                                         &&&XX.00    X0      &X&X&&&&&.&&&%&
                                                                                                                         &&%&&.X0X         X&X&&&XX&&&.&   &
                                                                                                                         &   &.0000      0XXX0X     XX.X   %
                                                                                                                         &   &.o0X0X&  0X0XXX0X   &&&&.X%&&X
                                                                                                                              X00XXXX0oXXXXoXX&oXXX&XXX&&&XX
                                                                                                                                        0XXXXXXXXXX0&&X%   X
                                                                                                                                                  0XX&.&   X`,
};

export const intake = {
  row: 3,
  art: `                                                      @@@  @@@@@@..@@
                                                 @@   @@@.M@%@@M@@@@@@@@@@@@@@@
                                              @@@@@@@.##%     M@M    @@@@@@@@@@@@@@@@@@@@
                                           @@    @.M#&M%&&%##MMMM     @%@@M@    @@@@@.@@ @@@@@@@@
                                         M%M##M#.&X%%&&&%###%##%%  #@       @@M..@   @@@
                                        #    &.%&&&----&&%&&&#&%&##%&@%#@##@.#M@@M@@
                                      X#%  %.&XX%&X&XXX&&&%%&&----&#%%#M@.M@   @
                                     &%&&%&.X&XX&%X&X&&&&&&&&&&%&&#&%M&.#M%###
                                    &    X.00oXX0  XX&X&&&XXX&&%&X&&&&#%   #
                                   0&   &.00oX      00XXXXXXXXXXXX%&.&M%%%&
                                   XX&&X.Xo          0oXX&X   XX&XX.&&&&&
                                  X   X&o00   0oo     oX0X      XX.&   X
                                  X   X.o* oo0oX0o     0oX0oXXXo0.&X&XX&
                                 o0XXXXoooooooxooo0    oo0Xo00oXX&X&&&X
                                 0X0o0.**xox*oooo0oXo 00      Xo.X   X
                                 0   0.x*xox*ooxooooooo0oooo000oXX   X
                                     o.*oxx+*xoooxoooo0o0ooooXo.oXXX0
                                            -----oxo*oooo*oooo0.X00Xo
                                                      -----oooo.o   X
                                                                X   o`,
};
