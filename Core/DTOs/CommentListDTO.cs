using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class CommentListDTO
    {
        public int CommentID { get; set; }
        public int UserID { get; set; }
        public string UserName { get; set; } = string.Empty;
        public int MovieID { get; set; }
        public string MovieName { get; set; } = string.Empty;
        public string CommentTitle { get; set; } = string.Empty;
        public string Comment { get; set; } = string.Empty;
        public DateTime CreateDate { get; set; }
        public DateTime? ModifyDate { get; set; }
    }
}
