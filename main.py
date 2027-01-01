
import json

words = ['комьюнити','креативность' ,'создание' ,'работа' ,'программирование',
      'мы' ,'дизайн' ,'брендбуки' ,'новое']


GRAM_PER_CHAR = 1000

word_leng = {word:len(word) * GRAM_PER_CHAR
              for word in words}

print(json.dumps(word_leng, ensure_ascii=False, indent=2))


    
        